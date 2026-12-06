import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;

/** Tool tạm để xem dữ liệu equipment thực tế trong DB. */
public class InspectEquipment {
    public static void main(String[] args) throws Exception {
        String url = "jdbc:mysql://localhost:3306/calishealth?allowPublicKeyRetrieval=true&useSSL=false";
        try (Connection connection = DriverManager.getConnection(url, "root", "12345678");
             Statement statement = connection.createStatement()) {

            System.out.println("=== SYSTEM exercises voi equipment NULL ===");
            try (ResultSet rs = statement.executeQuery(
                    "SELECT code, name, type FROM exercises WHERE source='SYSTEM' AND equipment IS NULL LIMIT 70")) {
                while (rs.next()) {
                    System.out.println(rs.getString("code") + " | " + rs.getString("type") + " | " + rs.getString("name"));
                }
            }

            System.out.println("=== workouts count ===");
            try (ResultSet rs = statement.executeQuery(
                    "SELECT w.code, w.name, w.source, COUNT(we.id) AS n FROM workout_entries w "
                            + "LEFT JOIN workout_exercises we ON we.workout_id = w.id GROUP BY w.id ORDER BY w.id LIMIT 40")) {
                while (rs.next()) {
                    System.out.println(rs.getString("code") + " | " + rs.getString("source") + " | n=" + rs.getInt("n") + " | " + rs.getString("name"));
                }
            }
        }
    }
}
