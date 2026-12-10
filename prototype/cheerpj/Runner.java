import java.io.*;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;

/**
 * ユーザのコード（Main クラス）を判定用に実行するためのラッパー。
 *
 * 引数: 入力ファイルのパス、出力ファイルのパス、制限時間（ミリ秒）
 * - 入力ファイルの内容を System.in として渡す
 * - System.out を出力ファイルに書き出す（判定に使う）
 * - System.err はそのまま画面に出す
 * - 制限時間を過ぎたら打ち切り、終了コード 124 で終わる
 */
public class Runner {
    public static void main(String[] args) throws Exception {
        String inputPath = args[0];
        String outputPath = args[1];
        long timeoutMs = Long.parseLong(args[2]);

        System.setIn(new FileInputStream(inputPath));
        ByteArrayOutputStream captured = new ByteArrayOutputStream();
        PrintStream originalOut = System.out;
        System.setOut(new PrintStream(captured, true, StandardCharsets.UTF_8));

        Throwable[] error = new Throwable[1];
        Thread worker = new Thread(() -> {
            try {
                Method m = Class.forName("Main").getMethod("main", String[].class);
                m.invoke(null, (Object) new String[0]);
            } catch (java.lang.reflect.InvocationTargetException e) {
                error[0] = e.getCause();
            } catch (Throwable e) {
                error[0] = e;
            }
        });
        worker.setDaemon(true);
        worker.start();
        worker.join(timeoutMs);

        System.out.flush();
        try (FileOutputStream fos = new FileOutputStream(outputPath)) {
            captured.writeTo(fos);
        }
        System.setOut(originalOut);

        if (worker.isAlive()) {
            System.err.println("TIMEOUT: " + timeoutMs + " ms を超えたため打ち切りました");
            System.exit(124);
        }
        if (error[0] != null) {
            error[0].printStackTrace();
            System.exit(1);
        }
        System.exit(0);
    }
}
