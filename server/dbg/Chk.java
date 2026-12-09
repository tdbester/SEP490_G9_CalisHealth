import java.sql.*;
public class Chk {
  public static void main(String[] a) throws Exception {
    String url = "jdbc:mysql://localhost:3306/calishealth?createDatabaseIfNotExist=true";
    try (Connection c = DriverManager.getConnection(url, "root", "12345678")) {
      String[] q = {
        "SELECT u.id, u.email, u.created_at FROM users u WHERE u.role='MEMBER' ORDER BY u.id DESC LIMIT 5",
        "SELECT mp.id, mp.user_id, mp.created_at FROM member_profiles mp ORDER BY mp.id DESC LIMIT 5"
      };
      for (String s : q) {
        System.out.println("--- " + s);
        try (Statement st = c.createStatement(); ResultSet r = st.executeQuery(s)) {
          while (r.next()) {
            StringBuilder sb = new StringBuilder();
            for (int i=1;i<=r.getMetaData().getColumnCount();i++) sb.append(r.getString(i)).append(" | ");
            System.out.println("  " + sb);
          }
        }
      }
    }
  }
}