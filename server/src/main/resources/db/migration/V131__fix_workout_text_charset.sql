-- Sua loi charset cua du lieu workout seed (V126): ket noi JDBC thieu characterEncoding=UTF-8
-- nen UTF-8 bi doc nhu CP850, vi du "Beginner · Health" luu thanh "Beginner ┬À Health".
--
-- Cach sua: chuyen nguoc CP850 -> UTF-8 o phia MySQL.
-- Idempotent va an toan: tren du lieu da dung, CONVERT(... USING cp850) tra ve NULL
-- (hoac dung bang gia tri cu) nen khong co dong nao bi thay doi.
-- Guard chan them: chi dung vao cot con chua ky tu rac cua mojibake.

UPDATE workout_entries SET
  name          = COALESCE(CONVERT(BINARY(CONVERT(name USING cp850)) USING utf8mb4), name),
  name_vi       = COALESCE(CONVERT(BINARY(CONVERT(name_vi USING cp850)) USING utf8mb4), name_vi),
  description   = COALESCE(CONVERT(BINARY(CONVERT(description USING cp850)) USING utf8mb4), description),
  description_vi = COALESCE(CONVERT(BINARY(CONVERT(description_vi USING cp850)) USING utf8mb4), description_vi)
WHERE name REGEXP '[┬├─╗║│╕]' OR name_vi REGEXP '[┬├─╗║│╕]'
   OR description REGEXP '[┬├─╗║│╕]' OR description_vi REGEXP '[┬├─╗║│╕]';
