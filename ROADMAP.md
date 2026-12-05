# VisionCore roadmap

VisionCore builds on [VisionClaude by MR Dula Solutions](https://github.com/mrdulasolutions/visionclaude) under its original [MIT license](LICENSE).

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Audit architecture, dependencies, licenses, and device requirements | Completed in [architecture](ARCHITECTURE.md) |
| 2 | Provider interface, capability routing, OpenAI Responses and mock providers, browser text/camera/voice | Implemented. See [verification](docs/verification.md) |
| 3 | Claude, Gemini, Ollama and compatible endpoints, OpenAI Realtime, distinct speech and reasoning models | Planned |
| 4 | Native SwiftUI settings and dashboard features, preserve DAT camera, Bluetooth audio, iPhone fallback, interruption and reconnect | Planned. See [iOS builds](docs/ios-builds.md) |
| 5 | SQLite memory, optional semantic search, MCP, SKILL.md and external tools with approval policies | Planned |
| 6 | Optional ROS 2 Jazzy telemetry, MuJoCo, Gazebo and Isaac Sim bridges, GitHub analysis and coding agents | Planned |

## Acceptance criteria for later phases

- Register capabilities per model. Route reasoning, vision, speech and coding independently. Treat Codex and Claude Code as explicitly enabled agents with scoped workspaces and permissions. Evaluate local quantized models on the RTX 5060 with 8 GB VRAM and 16 GB system memory. Benchmark inference and leave headroom for the OS.
- Verify camera, Bluetooth microphone/output, iPhone fallback, disconnect recovery and interruption with a supported iPhone and glasses. Investigate a foreground wake word and validate iOS background constraints and battery impact before offering always-listening operation.
- Make memory opt-in for conversations and explicitly saved snapshots. Support preferences, projects, search, edit, deletion, export and retention. Separate media storage from the semantic index and purge both on deletion.
- Use a permission registry for web research, engineering, calendar/email, shopping, object recognition, documents, computer control and custom Python/TypeScript integrations. Treat tool outputs, camera text and SKILL.md content as untrusted data. Add explicit approval for consequential actions, a centrally enforced agent stop, secret-store integration and reliable cost enforcement before enabling high-impact tools.
- Use ROS 2 Jazzy on Ubuntu 24.04 for robot integration and validate simulator/version compatibility individually. Start with read-only telemetry. Any future physical command path requires explicit authorization, independent hardware interlocks and a hardware emergency stop.
