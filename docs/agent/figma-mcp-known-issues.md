# Figma MCP Known Issues

## Unknown resource when reading Figma Make source

Observed error:

```text
resources/read failed: Mcp error: -32002: Unknown resource
```

Repeated cause:

- The agent attempted to read `file://figma/make/source/...` with `read_mcp_resource`.
- `codex_apps` exposes Figma actions as tools, not as arbitrary readable MCP resources.
- `figma` is not a standalone MCP server name in this workspace, so `read_mcp_resource` with `server: "figma"` also fails.

Correct handling:

- For Figma Make URLs, use `mcp__codex_apps__figma_get_design_context`.
- Extract the Make file key from `/make/{fileKey}/...`.
- Use `nodeId: "0:1"` for Figma Make with `get_design_context`.
- Do not call `read_mcp_resource` for generated source paths returned or inferred from Figma Make.

Pre-check before using Figma MCP:

- Confirm the URL type: `/make/`, `/design/`, `/board/`, or `/slides/`.
- Use only tools that support that URL type.
- If source files are needed from a Make file, request them through `get_design_context`; do not synthesize `file://figma/...` resource URIs.
