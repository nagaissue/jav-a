# 試作：ブラウザ内でのJava 21の実行（CheerpJ 5.0）

Jav-Aで「ブラウザ内でJavaを実行する」方式が成り立つかを確かめるための試作です。本番のアプリのコードではありません。

## ファイル

| ファイル | 内容 |
|---|---|
| `index.html` | Javaのソースを `javac` でコンパイルし、実行して標準出力を取り出すページ |
| `Runner.java` | ユーザのコード（`Main`）を判定用に実行するラッパー。標準入力を渡し、標準出力をファイルに書き出す |
| `host.html` | `index.html` をiframeで開き、制限時間を過ぎたらiframeを読み込み直して強制終了するページ |

## 動かし方

HTTP Range リクエストに対応したWebサーバーで、このフォルダを配信します（`file://` では動きません）。

```
npx http-server prototype/cheerpj -p 8765 -c-1
```

`http://localhost:8765/`（単体）または `http://localhost:8765/host.html`（無限ループ対策つき）を開きます。

## 確認結果（2026-12-10、Windows 11、Playwright の Chromium で計測）

### 動いたこと

- **Java 21**：CheerpJ 5.0 の `cheerpjInit({ version: 21 })` で `java.version` は `21.0.13`
- **Java 21 の文法**：record、sealed interface、switch のパターンマッチング、record パターン、テキストブロック、`var`、Stream API が動いた
- **スレッド**：`Thread` と `synchronized`、仮想スレッド（`Executors.newVirtualThreadPerTaskExecutor()`）が動いた
- **ブラウザ内でのコンパイル**：`cheerpjRunMain("com.sun.tools.javac.Main", "", ...)` で `javac` が動いた
- **標準入力**：`Runner` が `System.setIn` でファイルの内容を渡し、Scanner で読めた
- **標準出力だけを取り出す**：`Runner` が `System.out` をファイル（`/files/`）に書き出し、JavaScript から `cjFileBlob` で読めた。`System.err` やコンパイルエラーは別の画面（`id="console"` の要素）に出るので、判定には混ざらない
- **コンパイルエラー**：`javac` の終了コードが 1 になり、エラーメッセージ（行番号つき）が画面に出た
- **実行時例外**：終了コードが 1 になり、例外名が画面に出た
- **COOP/COEP ヘッダーは不要**：`crossOriginIsolated` が `false` のままで全部動いた。そのため coi-serviceworker は使わなくてよい

### 計測した時間と通信量

| 項目 | 初回の訪問 | 2回目以降の訪問（キャッシュあり） |
|---|---|---|
| ページの準備（`cheerpjInit`） | 約0.6〜2.2秒 | 約0.03秒 |
| 1回目の実行（コンパイル＋実行） | 約7〜8.5秒 | 約4秒 |
| 2回目以降の実行 | 約2.5〜3秒 | 約2.5〜3秒 |
| 通信量 | 約16 MB（ほぼ全部がCheerpJのCDN） | 約0.3 MB |

- 1回目の実行が遅いのは、`javac` の部品をその場でダウンロードして準備するため。ページを開いたときに裏で一度コンパイルしておく（ウォームアップ）か、`preloadResources` で先に読み込めば、ユーザが感じる待ち時間を減らせる見込み

### 問題点と対策

> **追記（2026-12-10、アプリ本体の作成時）**：下の 1. の「iframeを読み込み直す」対策は、**一度もコンパイルしていない状態でしか効かない**ことがわかりました。先に普通のプログラムを1回実行して温めたあとで無限ループを動かすと、CheerpJ がブラウザに処理を返さなくなり、画面全体が固まって `host.html` の見張りも動きません。アプリ本体では、コンパイル前にユーザのコードのループへ制限時間の見張りを差し込む方式に変えました（`src/judge/instrument.ts`、`public/runner/Runner.java`）。

1. **無限ループを `Runner` の中では打ち切れない**
   - CheerpJ はJavaのスレッドをブラウザの1本のスレッドの上で交代に動かすため、ループが回り続けると、見張り役のスレッド（`Thread.join(timeout)`）に順番が回ってこない。空のループ、計算だけのループ、`println` 入りのループのどれでも同じだった
   - 対策：実行部分をiframeに分け、外側のページで時間を測る。時間切れならiframeを読み込み直して強制終了する（`host.html`）。制限5秒に対して 5.02 秒で検知でき、読み込み直した後の実行も約3秒で正常に動いた
2. **例外のスタックトレースに行番号が出ない**
   - `at Main.main(Unknown Source)` となり、`ArrayIndexOutOfBoundsException` のメッセージ（`Index 5 out of bounds for length 3`）も出なかった。エラーの日本語解説は、例外の種類をもとに作る必要がある。`javac -g` で改善するかは未確認
3. **ライセンス**
   - CheerpJ の Community ライセンス（無料）は、個人・教育・趣味での利用と1人の事業者が対象で、CheerpJ の CDN から読み込む使い方に限られる。アプリ内に「Built with CheerpJ」の表示が必要。ライセンスキーなしでは非商用ライセンスの表示が出るとされている（今回の画面では目立つ表示は見当たらなかった）
   - 出典：https://cheerpj.com/licensing/

### まだ確認していないこと

- GitHub Pages に置いたときの動作。CheerpJ 本体は CDN から読み込み、ユーザのコードは `/str/` に置くので、GitHub Pages から JAR などを配信する必要はなく、問題は起きにくい見込み
- Firefox と Safari での動作
- スマートフォンでの動作
- 実行中にページ全体の操作がどの程度重くなるか

## 参考

- CheerpJ ドキュメント：https://cheerpj.com/docs/
- CheerpJ 5.0 の発表：https://labs.leaningtech.com/blog/cheerpj-5.0.html
- `cheerpjInit` の設定：https://cheerpj.com/docs/reference/cheerpjInit
- ファイルシステム（`/str/`、`/files/`）：https://cheerpj.com/docs/explanation/File-System-support
