import fs from 'node:fs';
import { queryDatabase } from '../scripts/lib/supabase-management.mjs';
const sql=fs.readFileSync('supabase/migrations/20261028_catalog_generated_column_write_permissions.sql','utf8');
const result=await queryDatabase(sql); console.log(JSON.stringify(result));
