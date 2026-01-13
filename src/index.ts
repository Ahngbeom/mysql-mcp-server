#!/usr/bin/env node
/**
 * Custom MySQL MCP Server
 *
 * MCP(Model Context Protocol)를 통해 Claude Code에서 MySQL 데이터베이스에 접근
 *
 * 환경변수:
 *   MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASS, MYSQL_DB
 */

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import mysql, { Pool, RowDataPacket } from "mysql2/promise";

// 환경변수에서 연결 정보 읽기
const config = {
  host: process.env.MYSQL_HOST || "localhost",
  port: parseInt(process.env.MYSQL_PORT || "3306"),
  user: process.env.MYSQL_USER || "root",
  password: process.env.MYSQL_PASS || "",
  database: process.env.MYSQL_DB || "mysql",
};

let pool: Pool | null = null;

// 연결 풀 생성
function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      ...config,
      waitForConnections: true,
      connectionLimit: 5,
      queueLimit: 0,
      connectTimeout: 10000,
    });
  }
  return pool;
}

// 쿼리 실행 (읽기 전용)
async function executeQuery(sql: string): Promise<RowDataPacket[]> {
  const conn = getPool();
  const [rows] = await conn.query<RowDataPacket[]>(sql);
  return rows;
}

// MCP 서버 생성
const server = new Server(
  {
    name: "mysql-mcp-server",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
      resources: {},
    },
  }
);

// 도구 목록 정의
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "query",
        description: "Execute a read-only SELECT query and return results.",
        inputSchema: {
          type: "object",
          properties: {
            sql: {
              type: "string",
              description: "The SELECT SQL query to execute (read-only)",
            },
          },
          required: ["sql"],
        },
      },
      {
        name: "list_tables",
        description: "List all tables in the current database",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "describe_table",
        description: "Show the structure of a table (columns, types, keys)",
        inputSchema: {
          type: "object",
          properties: {
            table: {
              type: "string",
              description: "Table name to describe",
            },
          },
          required: ["table"],
        },
      },
      {
        name: "show_indexes",
        description: "Show indexes on a table",
        inputSchema: {
          type: "object",
          properties: {
            table: {
              type: "string",
              description: "Table name",
            },
          },
          required: ["table"],
        },
      },
      {
        name: "show_create_table",
        description: "Show the CREATE TABLE statement for a table",
        inputSchema: {
          type: "object",
          properties: {
            table: {
              type: "string",
              description: "Table name",
            },
          },
          required: ["table"],
        },
      },
      {
        name: "explain",
        description: "Show query execution plan",
        inputSchema: {
          type: "object",
          properties: {
            sql: {
              type: "string",
              description: "The SQL query to explain",
            },
          },
          required: ["sql"],
        },
      },
    ],
  };
});

// 도구 실행 핸들러
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "query": {
        const sql = (args as { sql: string }).sql;
        const trimmedSql = sql.trim().toLowerCase();

        // 읽기 전용: SELECT, SHOW, DESCRIBE, EXPLAIN만 허용
        const allowedPrefixes = ["select", "show", "describe", "explain"];
        const isReadOnly = allowedPrefixes.some(prefix => trimmedSql.startsWith(prefix));

        if (!isReadOnly) {
          return {
            content: [
              {
                type: "text",
                text: "Error: This server is read-only. Only SELECT, SHOW, DESCRIBE, EXPLAIN queries are allowed.",
              },
            ],
            isError: true,
          };
        }

        const rows = await executeQuery(sql);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(rows, null, 2),
            },
          ],
        };
      }

      case "list_tables": {
        const rows = await executeQuery("SHOW TABLES");
        const tables = rows.map((row) => Object.values(row)[0]);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(tables, null, 2),
            },
          ],
        };
      }

      case "describe_table": {
        const table = (args as { table: string }).table;
        const rows = await executeQuery(`DESCRIBE \`${table}\``);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(rows, null, 2),
            },
          ],
        };
      }

      case "show_indexes": {
        const table = (args as { table: string }).table;
        const rows = await executeQuery(`SHOW INDEX FROM \`${table}\``);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(rows, null, 2),
            },
          ],
        };
      }

      case "show_create_table": {
        const table = (args as { table: string }).table;
        const rows = await executeQuery(`SHOW CREATE TABLE \`${table}\``);
        return {
          content: [
            {
              type: "text",
              text: rows[0]?.["Create Table"] || "Table not found",
            },
          ],
        };
      }

      case "explain": {
        const sql = (args as { sql: string }).sql;
        const rows = await executeQuery(`EXPLAIN ${sql}`);
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(rows, null, 2),
            },
          ],
        };
      }

      default:
        return {
          content: [
            {
              type: "text",
              text: `Unknown tool: ${name}`,
            },
          ],
        };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [
        {
          type: "text",
          text: `MySQL Error: ${message}`,
        },
      ],
      isError: true,
    };
  }
});

// 리소스 목록 (스키마 정보 제공)
server.setRequestHandler(ListResourcesRequestSchema, async () => {
  try {
    const rows = await executeQuery("SHOW TABLES");
    const tables = rows.map((row) => Object.values(row)[0] as string);

    return {
      resources: tables.map((table) => ({
        uri: `mysql:///${config.database}/${table}`,
        mimeType: "application/json",
        name: `Table: ${table}`,
        description: `Schema and sample data from ${table}`,
      })),
    };
  } catch {
    return { resources: [] };
  }
});

// 리소스 읽기 (테이블 스키마 + 샘플 데이터)
server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
  const uri = request.params.uri;
  const match = uri.match(/mysql:\/\/\/([^/]+)\/(.+)/);

  if (!match) {
    throw new Error(`Invalid resource URI: ${uri}`);
  }

  const [, , table] = match;

  const structure = await executeQuery(`DESCRIBE \`${table}\``);
  const sample = await executeQuery(`SELECT * FROM \`${table}\` LIMIT 5`);
  const countResult = await executeQuery(`SELECT COUNT(*) as count FROM \`${table}\``);

  return {
    contents: [
      {
        uri,
        mimeType: "application/json",
        text: JSON.stringify({
          table,
          rowCount: countResult[0]?.count,
          columns: structure,
          sampleData: sample,
        }, null, 2),
      },
    ],
  };
});

// 서버 시작
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // 연결 테스트
  try {
    await executeQuery("SELECT 1");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`MySQL connection failed: ${message}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
