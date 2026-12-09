import java.sql.*;
public class Chk2 {
  public static void main(String[] a) throws Exception {
    String url = "jdbc:mysql://localhost:3306/calishealth?createDatabaseIfNotExist=true";
    try (Connection c = DriverManager.getConnection(url, "root", "12345678")) {
      String[] q = {
        "SELECT id, user_id, plan_month, template_id, created_at, updated_at FROM member_schedules ORDER BY id DESC LIMIT 5",
        "SELECT id, schedule_id, schedule_date, workout_id, status, source, created_at FROM member_schedule_entries ORDER BY id DESC LIMIT 8",
        "SELECT id, member_profile_id, workout_name, session_date, status, started_at, finished_at, active_seconds, total_reps, source FROM workout_sessions ORDER BY id DESC LIMIT 8"
      };
      for (String s : q) {
        System.out.println("--- " + s);
        try (Statement st = c.createStatement(); ResultSet r = st.executeQuery(s)) {
          while (r.next()) {
            StringBuilder sb = new StringBuilder();
            for (int i=1;i<=r.getMetaData().getColumnCount();i++) sb.append(r.getString(i)).append(" | ");
            System.out.println("  " + sb);
          }
        } catch (Exception e) { System.out.println("  ERR " + e.getMessage()); }
      }
    }
  }
}