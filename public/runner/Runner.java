import java.io.*;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;

/**
 * ユーザのコード（Main クラス）を判定用に実行するためのラッパー。
 *
 * 引数: 入力ファイルのパス、出力ファイルのパス、制限時間（ミリ秒）
 * - 入力ファイルの内容を System.in として渡す
 * - System.out を出力ファイルに書き出す（判定に使う）
 * - System.err はそのまま画面（id="console"）に出す
 * - 制限時間を過ぎたら終了コード 124 で終わる
 *
 * 無限ループ対策
 * ユーザのコードのループには、コンパイル前に __JavA.tick() が差し込まれている（src/judge/instrument.ts）。
 * 制限時間を過ぎると tick() が __JavA.Timeout を投げてループを抜ける。
 * CheerpJ では、温まったコードがループし続けるとブラウザに処理を返さず画面全体が固まるため、
 * Java側で確実にループを止める必要がある。
 */
public class Runner {
    /** 見張りでループを止めた（時間切れ） */
    static final int TIMEOUT_EXIT_CODE = 124;
    /** 時間切れで、ユーザのスレッドがまだ動いている（親の画面が実行環境を作り直す） */
    static final int STILL_RUNNING_EXIT_CODE = 125;

    public static void main(String[] args) throws Exception {
        String inputPath = args[0];
        String outputPath = args[1];
        long timeoutMs = Long.parseLong(args[2]);

        System.setIn(new FileInputStream(inputPath));
        ByteArrayOutputStream captured = new ByteArrayOutputStream();
        PrintStream originalOut = System.out;
        System.setOut(new PrintStream(captured, true, StandardCharsets.UTF_8));

        // 見張りのクラスは、差し込みなしで実行するとき（予備の経路）には無いので、リフレクションで呼ぶ
        try {
            Class.forName("__JavA").getMethod("start", long.class).invoke(null, timeoutMs);
        } catch (ClassNotFoundException e) {
            // 見張りなしで実行する
        }

        int[] exitCode = {0};
        Thread worker = new Thread(() -> {
            try {
                Method m = Class.forName("Main").getMethod("main", String[].class);
                m.invoke(null, (Object) new String[0]);
            } catch (java.lang.reflect.InvocationTargetException e) {
                Throwable cause = e.getCause();
                if (cause.getClass().getName().equals("__JavA$Timeout")) {
                    exitCode[0] = TIMEOUT_EXIT_CODE;
                } else {
                    cause.printStackTrace();
                    exitCode[0] = 1;
                }
            } catch (NoSuchMethodException | ClassNotFoundException | NullPointerException e) {
                System.err.println("MAIN_NOT_FOUND: Main クラスに public static void main(String[] args) が見つかりません");
                exitCode[0] = 2;
            } catch (Throwable e) {
                e.printStackTrace();
                exitCode[0] = 1;
            }
        });
        worker.setDaemon(true);
        worker.start();
        // 見張りが効かなかったとき（差し込めない書き方のループなど）のために、ここでも時間を区切る
        worker.join(timeoutMs + 1000);
        if (worker.isAlive()) exitCode[0] = STILL_RUNNING_EXIT_CODE;

        System.out.flush();
        try (FileOutputStream fos = new FileOutputStream(outputPath)) {
            captured.writeTo(fos);
        }
        System.setOut(originalOut);
        System.exit(exitCode[0]);
    }
}
