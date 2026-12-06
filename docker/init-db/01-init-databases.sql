#!/bin/bash
set -e

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  CREATE DATABASE user_db;
  CREATE DATABASE workspace_db;
  CREATE DATABASE project_db;
  CREATE DATABASE board_db;
  CREATE DATABASE task_db;
  CREATE DATABASE comment_db;
  CREATE DATABASE attachment_db;
  CREATE DATABASE activity_db;
  CREATE DATABASE notification_db;
  CREATE DATABASE webhook_db;
  CREATE DATABASE search_db;
  CREATE DATABASE report_db;
EOSQL
