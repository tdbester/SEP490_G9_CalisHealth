import java.sql.*;
public class Chk3 {
  public static void main(String[] a) throws Exception {
    String url = "jdbc:mysql://localhost:3306/calishealth?createDatabaseIfNotExist=true";
    try (Connection c = DriverManager.getConnection(url, "root", "12345678")) {
      String[] q = {
        "SELECT mp.id pid, mp.user_id, u.email FROM member_profiles mp JOIN users u ON u.id=mp.user_id WHERE u.id IN (55,54)",
        "SELECT * FROM member_schedule_entries WHERE schedule_id=17",
        "SELECT id, member_profile_id, workout_name, session_date, status, source FROM workout_sessions WHERE member_profile_id IN (SELECT mp.id FROM member_profiles mp JOIN users u ON u.id=mp.user_id WHERE u.id=55)",
        "SELECT COUNT(*) FROM workout_sessions WHERE member_profile_id IN (SELECT mp.id FROM member_profiles mp JOIN users u ON u.id=mp.user_id WHERE u.id=55)"
      };
      for (String s : q) {
        System.out.println("--- " + s);
        try (Statement st = c.createStatement(); ResultSet r = st.executeQuery(s)) {
          int mc = r.getMetaData().getColumnCount();
          while (r.next()) {
            StringBuilder sb = new StringBuilder();
            for (int i=1;i<=mc;i++) sb.append(r.getString(i)).append(" | ");
            System.out.println("  " + sb);
          }
        } catch (Exception e) { System.out.println("  ERR " + e.getMessage()); }
      }
    }
  }
}