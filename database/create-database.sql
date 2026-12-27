-- Run as the PostgreSQL superuser:  psql -U postgres -f create-database.sql
-- Replace the password first, and use the same one in backend/.env (DATABASE_URL).
CREATE ROLE civicsense WITH LOGIN PASSWORD 'change_this_password' CREATEDB;
CREATE DATABASE civicsense OWNER civicsense ENCODING 'UTF8' TEMPLATE template0;
CREATE DATABASE civicsense_test OWNER civicsense ENCODING 'UTF8' TEMPLATE template0;
