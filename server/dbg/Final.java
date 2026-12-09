import java.sql.*;
public class Final {
  public static void main(String[] a) throws Exception {
    String url = "jdbc:mysql://localhost:3306/calishealth?createDatabaseIfNotExist=true";
    try (Connection c = DriverManager.getConnection(url, "root", "12345678")) {
      String[] q = {
        "SELECT status, COUNT(*) c FROM media_files GROUP BY status",
        "SELECT COUNT(*) c FROM media_files WHERE status='ACTIVE' AND file_url LIKE 'https://res.cloudinary.com%'",
        "SELECT COUNT(*) c FROM exercises WHERE video_url LIKE 'https://res.cloudinary.com%'",
        "SELECT COUNT(*) c FROM exercises WHERE anatomy_image_url LIKE 'https://res.cloudinary.com%'",
        "SELECT COUNT(*) c FROM exercises WHERE video_url LIKE '%/trash/%'"
      };
      for (String s : q) {
        try (Statement st = c.createStatement(); ResultSet r = st.executeQuery(s)) {
          r.next();
          System.out.println(String.format("%-80s = %s", s, r.getString(1)));
        }
      }
    }
  }
}
