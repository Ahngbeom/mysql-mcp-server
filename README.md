# MySQL MCP Server

Claude Code에서 MySQL 데이터베이스에 접근하기 위한 **읽기 전용** MCP(Model Context Protocol) 서버입니다.

## 특징

- **읽기 전용**: SELECT, SHOW, DESCRIBE, EXPLAIN 쿼리만 허용
- **안전한 연결**: Connection Pool 사용
- **다양한 도구 제공**: 테이블 목록, 스키마 조회, 인덱스 확인, 실행 계획 분석

## 설치

```bash
npm install @ahngbeom/mysql-mcp-server
```

또는 직접 빌드:

```bash
git clone https://github.com/ahngbeom/mysql-mcp-server.git
cd mysql-mcp-server
npm install
npm run build
```

## 사용법

### Claude Code 설정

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

### 환경 변수

| 변수 | 설명 | 기본값 |
|------|------|--------|
| `MYSQL_HOST` | MySQL 호스트 | `localhost` |
| `MYSQL_PORT` | MySQL 포트 | `3306` |
| `MYSQL_USER` | 사용자 이름 | `root` |
| `MYSQL_PASS` | 비밀번호 | (없음) |
| `MYSQL_DB` | 데이터베이스 이름 | `mysql` |

## 제공 도구

### `query`
읽기 전용 SQL 쿼리를 실행합니다.
```
SELECT * FROM users LIMIT 10
```

### `list_tables`
현재 데이터베이스의 모든 테이블을 조회합니다.

### `describe_table`
테이블의 구조(컬럼, 타입, 키)를 확인합니다.

### `show_indexes`
테이블의 인덱스 정보를 조회합니다.

### `show_create_table`
테이블의 CREATE TABLE 문을 확인합니다.

### `explain`
쿼리의 실행 계획을 분석합니다.

## 보안 참고사항

- 이 서버는 **읽기 전용**으로 설계되었습니다
- INSERT, UPDATE, DELETE, DROP 등의 쿼리는 차단됩니다
- 프로덕션 환경에서는 읽기 전용 DB 사용자 계정 사용을 권장합니다

## 라이선스

MIT
