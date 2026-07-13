<!-- 关联业务：神农小程序在 macOS 本地执行 Taro 构建与发布前验证。 -->
# Taro macOS Build Known Issues

## Rust system-configuration panic

Observed error:

```text
thread 'tokio-runtime-worker' panicked at system-configuration-0.5.1/src/dynamic_store.rs
Attempted to create a NULL object.
```

Repeated behavior:

- `npm run build:weapp` prints the panic and then remains running without producing a bundle.
- The failure occurs in the Taro macOS Rust toolchain before a normal application compilation result is returned.
- The panic occurs in the restricted execution environment; the same repository and command complete successfully when allowed to read the macOS system configuration outside that restriction.

Correct handling:

- Stop the hung build process; do not leave it running in the background.
- Run `npm run type-check` as the independent TypeScript contract check.
- Report the Taro build as unverified even when type checking succeeds.
- After approval, rerun the build outside the restricted execution environment instead of repeating it unchanged in the sandbox.

Pre-check before retrying:

- Confirm the active Node.js and Taro versions match the repository configuration.
- Confirm the command runs in a macOS session allowed to read system network configuration.
- After the toolchain issue is repaired, rebuild `dist` and verify the target page in WeChat DevTools before upload.

## Tailwind source scan emits invalid WXSS selector

Observed error:

```text
[ WXSS 文件编译错误] ./app.wxss(1:2): unexpected `\\` at pos 2
```

Root cause:

- Tailwind scans all configured `src` TypeScript and TSX source text, including comments and ordinary Boolean expressions.
- A raw token in the form `!visible` is interpreted as an important Tailwind utility and produces the escaped selector `.\\!visible`.
- WeChat's WXSS compiler rejects that selector before the page can render, leaving the simulator screen blank.

Correct handling:

- Do not use raw `! + utility-name` tokens in files matched by Tailwind's `content` configuration; prefer explicit Boolean comparisons such as `visible === false`.
- Keep related explanatory comments free of the same raw token because comments are scanned too.
- `npm run build:weapp` and `npm run build:weapp:dev` run `scripts/verify-weapp-wxss.mjs` after compilation and fail before upload when this selector is present.
