# HANDOVER

Claude Codeによる編集履歴です。記録のルールは [AGENTS.md](AGENTS.md) を参照してください。

## 2026-12-10

- 変更したファイル：HANDOVER.md
- 内容：GitHub Pagesを有効化し（ユーザ）、試作をGitHub Pages上で動かした結果を記録した（ユーザがブラウザで確認し、画面のスクリーンショットを共有）
  - 単体のページ（prototype/cheerpj/）と無限ループ対策つきのページ（prototype/cheerpj/host.html）の両方が開けた
  - Java 21（21.0.13）で、record、recordパターン、Stream API、Thread、仮想スレッドを含むサンプルが正しく動き、標準出力が期待どおりに表示された
  - System.err の出力（stderr test）は、判定に使う標準出力とは別の欄に表示された
  - 計測：cheerpjInit 48ms、1回目の javac 6,170ms（終了コード0）、1回目の実行 744ms（終了コード0）。GitHub Pagesからの転送量はほぼ0MB（CheerpJ本体はCDNから読み込むため）
  - 「Built with CheerpJ」の表示を確認した。非商用ライセンスの警告などは画面に見当たらなかった
  - COOP／COEPヘッダーなしで、GitHub Pages上でも動くことを確認した
- 未確認：使ったブラウザの種類（初回の訪問かどうか）、host.html で無限ループが制限時間で止まるか、FirefoxとSafari、スマートフォン
- 次にやること
  - 未確認の項目をユーザが確認する
  - 昇級問題の模範解答をいつ見せるかを決める
  - リポジトリの初期構成（フォルダと問題データのJSON仕様）、第1章の解説と問題の作成

- 変更したファイル：README.md
- 内容：Javaの実行方式をブラウザ内実行（CheerpJ 5.0）に確定した（ユーザの決定）。技術スタックの表を確定版に直し、リポジトリ構成に prototype/ を加えた
  - 前提：CheerpJのCommunityライセンス（無料）を使うため、CDNから読み込み、アプリ内に「Built with CheerpJ」を表示する
  - 無限ループ対策は、実行部分をiframeに分けて時間切れなら読み込み直す方式にする
- 次にやること
  - GitHub Pagesに置いて動作を確認する（Pagesの有効化が必要）。FirefoxとSafariでも確認する
  - 昇級問題の模範解答をいつ見せるかを決める
  - リポジトリの初期構成（フォルダと問題データのJSON仕様）、第1章の解説と問題の作成

- 変更したファイル：prototype/cheerpj/index.html、prototype/cheerpj/Runner.java、prototype/cheerpj/host.html、prototype/cheerpj/README.md（すべて新規作成）
- 内容：最初の試作として、CheerpJ 5.0でブラウザ内でJava 21をコンパイル・実行できるかを確かめた。結果の詳細は prototype/cheerpj/README.md
  - Java 21の文法（record、switchのパターンマッチング、仮想スレッドなど）、ブラウザ内でのjavac、Scannerへの入力、標準出力だけの取り出し、コンパイルエラーと実行時例外の検出が動いた
  - COOP/COEPヘッダーは不要だった（coi-serviceworkerは使わなくてよい）
  - 初回の訪問は通信量が約16MB、最初の実行まで約7〜8.5秒。2回目以降の訪問は約0.3MB、約4秒。2回目以降の実行は約2.5〜3秒
  - 無限ループはJava側では打ち切れなかった。実行部分をiframeに分け、時間切れならiframeを読み込み直す方法で強制終了できた
  - 例外のスタックトレースに行番号と詳しいメッセージが出なかった
- 次にやること
  - 試作の結果をもとに、ブラウザ内実行（CheerpJ）で確定してよいかを決める
  - GitHub Pagesに置いて動作を確認する（Pagesの有効化が必要）。FirefoxとSafariでも確認する
  - 昇級問題の模範解答をいつ見せるかを決める
  - リポジトリの初期構成（フォルダと問題データのJSON仕様）、第1章の解説と問題の作成

- 変更したファイル：README.md
- 内容：確定した技術スタックに合わせて更新した。「技術スタック（予定）」を確定版の表に書き換え、サーバーを持たない構成にしたため、リポジトリ構成の予定からbackendをなくし、解説用のlessonsを加えた。ライセンスの説明から「非公開リポジトリ」の記述を外し、公開しているが再利用は許可していないことを書いた
- 次にやること：最初の試作（ブラウザ内でのJava 21の実行と、GitHub Pagesでのヘッダーの確認）

- 変更したファイル：HANDOVER.md
- 内容：この日の決定事項を記録した（詳細と比較の経緯はNotionの「Java学習アプリ 企画・制作計画」15章）
  - 開発の優先順位：ポートフォリオとしての見栄えより、できるだけシンプルで運用しやすいことを優先する
  - 技術スタックを確定した
    - 画面：TypeScript、React、Vite
    - コードエディタ：CodeMirror 6
    - 見た目：Tailwind CSSのみ（部品ライブラリは使わない）
    - Javaのバージョン：Java 21（教材も実行環境も合わせる）
    - Javaの実行：ブラウザ内実行を最優先。試作で条件を満たせなければ、サーバーレスへの切り替えを相談する
    - データ：問題はJSON、章の解説はMarkdown、進捗はブラウザ（localStorage）。データベースとログイン機能は持たない
    - 自動チェック：GitHub Actions（型チェックとビルド、JSON Schemaによる問題データの形式チェック、Vitestから本物のJDK 21を呼び出して全問題の模範解答をテスト、Playwrightで代表的な問題のブラウザ内実行を確認）
    - 公開先：GitHub Pages
  - リポジトリを公開リポジトリに変更した（GitHub Pagesを無料で使うため）。ライセンスは引き続き設定しない
  - 昇級問題の正解データは完全には隠さない。期待する出力をハッシュ値で持つなど、簡単には見えない程度の対策にする
- 次にやること
  - README.mdの更新（技術スタックを「決定」にする、「非公開リポジトリ」の記述を直す）
  - 最初の試作：ブラウザ内でJava 21の文法が動くか、実行速度、初回の読み込み、ライセンス条件、GitHub Pages上で必要なヘッダー（COOP／COEP）をcoi-serviceworkerで補えるかを確認する
  - 昇級問題の模範解答をいつ見せるかを決める
  - リポジトリの初期構成（フォルダと問題データのJSON仕様）、第1章の解説と問題の作成

## 2026-12-09

- 変更したファイル：AGENTS.md（新規作成）、CLAUDE.md、HANDOVER.md
- 内容：AIへの指示をAGENTS.mdに移し、CLAUDE.mdはAGENTS.mdへのリンクだけにした。AGENTS.mdでは、HANDOVER.mdの記録順を「新しい順（先頭に追加）」に変更し、コミット時のAuthorとCommitterを `Claude [使用モデル] <noreply@anthropic.com>` にするルールを追加した。HANDOVER.mdの冒頭にあるルールの参照先をAGENTS.mdに変更した
- 次にやること：この変更のコミットとpush

- 変更したファイル：CLAUDE.md、HANDOVER.md（新規作成）
- 内容：Claude Codeの編集履歴を日付とともにHANDOVER.mdに追記するルールをCLAUDE.mdにまとめた
- 次にやること：リポジトリの初期構成（フォルダと問題データのJSON仕様）、第1章の問題作成

- 変更したファイル：README.md
- 内容：「特徴」に3つの機能を追加した（章ごとの解説とサンプルコード、解答後の解説と模範解答、章ごとの正答率と苦手な章の表示）。Notionの計画ページ「5. 主な機能（MVP）」に追加した内容に合わせた
- 次にやること：昇級問題の模範解答をいつ見せるかを決める。リポジトリの初期構成（フォルダと問題データのJSON仕様）、第1章の解説と問題の作成
