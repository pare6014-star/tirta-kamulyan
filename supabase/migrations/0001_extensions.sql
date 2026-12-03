-- 0001_extensions.sql
-- Ekstensi yang dibutuhkan. gen_random_uuid() bawaan PostgreSQL 13+; pgcrypto dipasang untuk kelengkapan.

create extension if not exists pgcrypto;
