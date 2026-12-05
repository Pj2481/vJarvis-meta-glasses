# Install VisionCore Phase 2

## Windows 11

Install [Node.js 22 LTS or later](https://nodejs.org/en/download) and [Git for Windows](https://git-scm.com/download/win). In PowerShell:

```powershell
git clone --branch visioncore/phase-2 https://github.com/Pj2481/vJarvis-meta-glasses.git VisionCore
cd VisionCore
powershell -NoProfile -ExecutionPolicy Bypass -File .\visioncore\start.ps1
```

The execution policy argument applies to that launch only. If your organization's PowerShell policy prevents running the script, start with `cd visioncore` and `node --env-file-if-exists=.env server.js`.

## Ubuntu 24.04

Install Git with `sudo apt update && sudo apt install git`. Install Node.js 22 or newer via the [official Node.js download instructions](https://nodejs.org/en/download). Ubuntu's base distribution Node.js package may be older. Confirm with `node --version`.

```bash
git clone --branch visioncore/phase-2 https://github.com/Pj2481/vJarvis-meta-glasses.git VisionCore
cd VisionCore
./visioncore/start.sh
```

On either OS, open <http://localhost:3000>. The mock provider works immediately. Send a message, send a follow-up, then start the camera and attach a frame to a third message. The demo confirms receipt without analyzing the frame. Dictate is present when the browser exposes speech recognition. Review the transcript before sending. Enable **Read replies aloud** for speech playback, and use **Stop** to stop active dictation, playback or the current request. Cancellation may still result in a provider charge if the upstream request was accepted.

## OpenAI

1. Create an API key in your own [OpenAI project](https://platform.openai.com/api-keys) and enable API billing.
2. Copy `visioncore/.env.example` to `visioncore/.env`. Set `OPENAI_API_KEY` there or inject it into the server process using your OS or deployment secret manager. On Linux restrict a local file with `chmod 600 visioncore/.env`. On Windows keep it in your personal profile under your account's ACL.
3. Restart the backend and select **openai / gpt-4.1-mini**. Send a text turn, then optionally attach a nonsensitive frame. Confirm latency and input/output token counts appear.
4. Optionally set `VISIONCORE_OPENAI_MODELS` to a comma-separated list such as `gpt-4.1-mini:text+vision,gpt-4.1:text+vision`, using only capabilities confirmed for each available model. Configure a fallback in the dashboard. Any frame sent via a fallback may reach that provider.
5. Use a separate API project and review [OpenAI pricing](https://openai.com/api/pricing/) and account limits. Phase 2 reports token usage for successful final calls and caps output per call. Enforced application spending limits and monetary cost tracking are planned.

## Open on an iPhone browser

Use an HTTPS reverse proxy with a trusted certificate or a managed HTTPS preview. For example, on a Windows or Ubuntu host with a domain pointing to the proxy and inbound HTTPS available, generate a token with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Store it as `VISIONCORE_TOKEN` in the local environment. Keep the backend bound to loopback. Set a Caddy configuration using your actual domain:

```caddyfile
vision.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

In this configuration, set `VISIONCORE_PUBLIC_HOST=vision.example.com` so the backend accepts the original HTTPS host. Keep port 3000 private. After starting Caddy and VisionCore, open the HTTPS URL in Safari and enter the access token on the dashboard. The browser sends the token in a bearer header, keeps it in page memory and asks for it again after reload. Camera access needs HTTPS or localhost. The native app has a separate installation path in [iOS builds](ios-builds.md).
