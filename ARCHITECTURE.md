# VisionCore architecture

## Upstream audit

The fork and upstream HEAD matched at `a6e9cc37f46b912cee987d068edf13625e1b5998` at the start of the audit. The original MIT notice remains in [LICENSE](LICENSE). Third-party packages and the Meta SDK have their own terms. Review the [Meta SDK license and device requirements](https://github.com/facebook/meta-wearables-dat-ios) before distributing a wearable-enabled binary.

| Component | Current behavior and dependencies | Phase 2 treatment |
| --- | --- | --- |
| `ClaudeVision/ios` | SwiftUI, AVFoundation, Speech, Meta DAT SwiftPM (0.5.0 minimum), iOS 17 deployment target and Xcode 26 in the project spec. DAT handles glasses video. AVAudioSession handles Bluetooth audio. ClaudeBridge uses WebSockets with bounded reconnect. | Preserved for Phase 4 |
| `ClaudeVision/channel` | Bun with MCP SDK and lockfile. Bridges a WebSocket to Claude Code via stdio MCP, supports ElevenLabs speech and a LAN status page. Uses plaintext WebSockets in the documented legacy setup. | Preserved as the legacy native backend |
| `ClaudeVision/server` | Express/TypeScript Anthropic gateway with MCP subprocess support, in-memory history, CORS, dotenv and UUID. Includes a live shell smoke script. Package manifest uses version ranges and has no tracked lockfile. | Preserved independently |
| `ClaudeVision/setup.sh` | macOS-oriented setup, Homebrew, XcodeGen, API settings and native install hints. | New cross-platform launcher applies only to VisionCore |

The older architecture plan is preserved in [upstream notes](docs/upstream-architecture.md). The checked-in project spec is the source for the native build toolchain, including where the upstream README lists older Xcode requirements.

## Phase 2 request flow

The browser keeps a short transcript in page memory and sends text and, on request, a single JPEG frame to a same-origin Node.js service. Speech recognition and synthesis use browser APIs when available. The service validates the request, derives the required capabilities, and calls the preferred eligible provider/model. An optional fallback is selected only from compatible models after retryable provider errors. The provider contract returns text, token usage where available, and retryability on failure. Clients receive attempted routes and per-turn latency. Logs contain status, route, timing and usage metadata.

The OpenAI adapter calls the Responses API with external conversation history and `store: false`. Browser transcripts, images and raw audio have no VisionCore persistence in Phase 2. OpenAI and browser speech services have their own data processing policies. Only the current turn can carry an image. No model response has access to executables, plugins or device commands in Phase 2.

The default deployment is loopback. Network binding requires a configured bearer token and a trusted HTTPS reverse proxy or authenticated HTTPS preview with transport protected to the backend. TLS termination, multi-user identity, credential vaults, spending policies and persistent memory are separate milestones. Camera input is sent as untrusted model context. The absence of executable tools removes tool invocation from the Phase 2 attack surface.
