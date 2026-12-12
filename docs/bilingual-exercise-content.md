# Khảo sát: chuyển nội dung dài của bài tập sang DB song ngữ

Giai đoạn 1 của kế hoạch "hướng lai": nhãn ngắn giữ ở từ điển client, nội dung dài lưu song ngữ trong DB.

## Cấu trúc hiện tại (khảo sát ngày 2026-12-10)

### `exercises` (không có cột `description`)
| Cột | Kiểu | Ghi chú |
|---|---|---|
| `name` | varchar(150) NOT NULL | tên bài, tiếng Anh |
| `instructions` | text | hướng dẫn ngắn |
| `execution_steps` | text | các bước thực hiện |
| `type`, `category`, `difficulty_level`, `goal`, `target_skill`, `equipment`, `movement_group` | | nhãn ngắn, giữ ở từ điển client |

### `exercise_physiology_profiles` (1-1 với bài tập)
| Cột | Kiểu |
|---|---|
| `breathing_cue` | varchar(150) |
| `physiology_note` | text |
| `contraindications` | json |
| các cột số/enum khác | không cần dịch |

### `workout_entries` (buổi tập)
| Cột | Kiểu |
|---|---|
| `name` | varchar(120) |
| `description` | text |

## Cột cần thêm (Giai đoạn 1)

```sql
ALTER TABLE exercises
  ADD COLUMN name_vi varchar(150) DEFAULT NULL AFTER name,
  ADD COLUMN instructions_vi text DEFAULT NULL AFTER instructions,
  ADD COLUMN execution_steps_vi text DEFAULT NULL AFTER execution_steps;

ALTER TABLE exercise_physiology_profiles
  ADD COLUMN breathing_cue_vi varchar(150) DEFAULT NULL AFTER breathing_cue,
  ADD COLUMN physiology_note_vi text DEFAULT NULL AFTER physiology_note;

ALTER TABLE workout_entries
  ADD COLUMN name_vi varchar(120) DEFAULT NULL AFTER name,
  ADD COLUMN description_vi text DEFAULT NULL AFTER description;
```

Tất cả `DEFAULT NULL`: bài chưa có bản dịch thì API trả null và front-end rơi về bản tiếng Anh.

## Quy tắc hiển thị

- `vi`: dùng `*_vi` nếu có, ngược lại dùng bản tiếng Anh.
- `en`: luôn dùng bản tiếng Anh.
- Không tự sinh bản dịch. Member tạo bài tập thì không dịch: giữ nguyên ngôn ngữ member nhập.

## Bước tiếp theo

1. Migration thêm cột (số version kế tiếp: V117).
2. Entity + DTO + API trả cả hai bản.
3. Form content manager thêm ô tiếng Việt.
4. Front-end ưu tiên `*_vi` khi bật tiếng Việt.
5. Dịch nhóm bài dùng trong demo.
