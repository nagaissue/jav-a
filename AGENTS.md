# AI Instructions

## 編集履歴の記録（HANDOVER.md）

Claude Codeでリポジトリ内のファイルを編集したら、作業の最後に、その内容を日付とともに `HANDOVER.md` に追記すること。

- 追記先：リポジトリ直下の `HANDOVER.md`（無ければ作成する）
- 追記のみ行い、過去の記録は書き換えたり削除したりしない
- 新しい記録はファイルの先頭に追加する（新しい順に並べる）
- 日付は `YYYY-MM-DD` 形式で書く。同じ日の作業は同じ日付見出しの下にまとめてよい
- 書く内容
  - 変更したファイル
  - 何をしたか（変更内容の要約）
  - 未完了の作業や次にやること（あれば）

記入例：

```markdown
## 2026-12-09

- 変更したファイル：CLAUDE.md、HANDOVER.md
- 内容：編集履歴をHANDOVER.mdに記録するルールをCLAUDE.mdに追加
- 次にやること：リポジトリの初期構成、第1章の問題作成
```

## ブランチ

作業ごとにブランチを作ってコミットすること。運用の詳細は [docs/git-workflow.md](docs/git-workflow.md) を参照する。

- ブランチを切るまでもない小さな変更は、main に直接コミットしてよい（ユーザーの判断）
  - 例：AGENTS.md・HANDOVER.md・docs/ などの文書やルールの更新、README の小さな修正、誤字の修正
  - アプリの動き（src/、public/）、問題と解説（problems/、lessons/）、CI（.github/）の変更はブランチを作る
- ブランチは main から作り、名前は `種類/内容` にする（種類：`content`、`feat`、`fix`、`docs`、`ci`。例：`content/ch08`）
- push とプルリクエストの作成は、ユーザーの指示があったときに行う
- main へのマージはユーザーが行う

## コミット

ユーザーからコミットを指示されたら、Author と Committer の両方を `Claude [使用モデル] <noreply@anthropic.com>` にすること。

- `[使用モデル]` にはコミット時に使っているモデル名を入れる（例：`Claude Opus 5.5 <noreply@anthropic.com>`）
- git の `user.name` / `user.email` の設定には頼らず、コマンドで名前とメールアドレスを直接指定する
  - 例：`git -c user.name="Claude Opus 5.5" -c user.email="noreply@anthropic.com" commit --author="Claude Opus 5.5 <noreply@anthropic.com>"`
- コミットに含めるのは AI が編集したファイルだけにする
- コミットメッセージは日本語で書く
