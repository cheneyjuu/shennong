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
