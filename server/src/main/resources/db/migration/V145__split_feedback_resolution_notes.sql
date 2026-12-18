-- Tách ghi chú xử lý của Content Manager và Admin trên một đơn góp ý.
--
-- Trước đây cả hai vai trò ghi vào cùng cột `resolution_note`, nên khi Content
-- Manager chuyển tiếp đơn lên Admin kèm ghi chú, ghi chú đó bị ghi đè bởi kết
-- luận của Admin -> member (và danh sách của CM) không còn thấy ý kiến của CM.
--
-- `resolution_note` được giữ nguyên làm kết luận cuối cùng (cột đang được đọc ở
-- nhiều nơi), dữ liệu cũ được chép sang cột Admin vì trước đây chỉ Admin ghi đè.

ALTER TABLE member_feedback
    ADD COLUMN cm_resolution_note TEXT NULL,
    ADD COLUMN admin_resolution_note TEXT NULL;

UPDATE member_feedback
SET admin_resolution_note = resolution_note
WHERE resolution_note IS NOT NULL;
