# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 프로젝트 개요

Claude Code에서 MySQL 데이터베이스에 접근하기 위한 **읽기 전용** MCP(Model Context Protocol) 서버입니다. SELECT, SHOW, DESCRIBE, EXPLAIN 쿼리만 허용되며, INSERT/UPDATE/DELETE/DROP 등의 쓰기 작업은 차단됩니다.

## 빌드 및 실행 명령어

```bash
# 빌드 (TypeScript → JavaScript)
npm run build

# 개발 모드 (tsx로 직접 실행)
npm run dev

# 빌드된 서버 실행
npm start
```

## 환경 변수 설정

서버 실행 시 필요한 환경 변수:
- `MYSQL_HOST`: MySQL 호스트 (기본값: localhost)
- `MYSQL_PORT`: MySQL 포트 (기본값: 3306)
- `MYSQL_USER`: 사용자 이름 (기본값: root)
- `MYSQL_PASS`: 비밀번호
- `MYSQL_DB`: 데이터베이스 이름 (기본값: mysql)

## 아키텍처

단일 파일 구조(`src/index.ts`)로, 다음 컴포넌트로 구성:

1. **Connection Pool**: `mysql2/promise`를 사용한 커넥션 풀 관리 (최대 5개 연결)
2. **MCP Server**: `@modelcontextprotocol/sdk`를 사용한 서버 구현
3. **Tool Handlers**: 6개의 읽기 전용 도구 제공
   - `query`: SELECT/SHOW/DESCRIBE/EXPLAIN 쿼리 실행
   - `list_tables`: 테이블 목록 조회
   - `describe_table`: 테이블 구조 확인
   - `show_indexes`: 인덱스 정보 조회
   - `show_create_table`: CREATE TABLE 문 확인
   - `explain`: 실행 계획 분석
4. **Resource Handlers**: 테이블별 스키마 및 샘플 데이터 리소스 제공

## 쿼리 보안

`query` 도구는 SQL 문자열의 접두사를 검사하여 읽기 전용 쿼리만 허용합니다:
- 허용: `select`, `show`, `describe`, `explain`
- 차단: 그 외 모든 쿼리 (INSERT, UPDATE, DELETE, DROP 등)

## Claude Code 설정 예시

`~/.claude.json` 또는 프로젝트의 `.mcp.json`에 추가:

```json
{
  "mcpServers": {
    "mysql": {
      "command": "npx",
      "args": ["@ahngbeom/mysql-mcp-server"],
      "env": {
        "MYSQL_HOST": "localhost",
        "MYSQL_PORT": "3306",
        "MYSQL_USER": "your_user",
        "MYSQL_PASS": "your_password",
        "MYSQL_DB": "your_database"
      }
    }
  }
}
```
