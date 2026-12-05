# Build and install the native iPhone client

Phase 2 can be used on the iPhone through the browser. This guide covers building the inherited VisionClaude native app for development and hardware checks. The native client still speaks the legacy Claude channel protocol. VisionCore's native transport migration is Phase 4.

Use Xcode 26 on a compatible macOS host with the iOS SDK installed. The project sets a deployment target of iOS 17. Check the selected Meta DAT version for any higher requirement and use current Meta AI and glasses firmware. Windows and Linux can run the VisionCore backend and drive a remote iOS build.

## Local Mac and physical iPhone

1. On the Mac, open Xcode and install the iOS platform if prompted. Sign in in **Xcode → Settings → Accounts**. Clone the fork and check out the Phase 2 branch. Open `ClaudeVision/ios/ClaudeVision.xcodeproj`. To regenerate the project from `project.yml`, install XcodeGen and run `xcodegen generate` from `ClaudeVision/ios` before changing signing settings.
2. Select the ClaudeVision target and use **Signing & Capabilities → Automatically manage signing**. Select your team and enter a unique bundle ID such as `com.yourname.visioncore`. Xcode's Personal Team may work for a direct on-device development build when its signing and capability restrictions permit. A paid Apple Developer Program team is needed for TestFlight and App Store distribution.
3. In the target's **Build Settings**, add user-defined settings `VISIONCORE_META_APP_ID` and `VISIONCORE_META_CLIENT_TOKEN` for your Meta app using an untracked build configuration or build-environment injection. Register a Wearables app in the Meta portal and enter the same Apple team ID and bundle identifier. Configure the app-link scheme to match the project's `claudevision` scheme and use the tester channel where applicable. These client values are embedded in the compiled app. Keep general-purpose secrets out of the iOS bundle.
4. Connect the unlocked iPhone via USB, trust the Mac, enable **Settings → Privacy & Security → Developer Mode** as prompted, and restart and confirm. Select the iPhone as the Xcode run destination and press **Run**. Allow camera, microphone, speech recognition, Bluetooth and local network access as requested.
5. Pair supported glasses in Meta AI. Follow the SDK's developer or tester onboarding for the selected release, open the native app's glasses setting, approve the handoff in Meta AI, and select the Ray-Ban camera. Test the glasses camera and Bluetooth audio, then switch to the iPhone camera. To test a native conversation in Phase 2, use the legacy channel instructions in the original README.

References: [Apple device setup](https://developer.apple.com/documentation/xcode/running-your-app-in-simulator-or-on-a-device), [Developer Mode](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device), [Meta DAT APIs and setup](https://github.com/facebook/meta-wearables-dat-ios).

## Cloud Mac and TestFlight from Windows or Linux

Options include GitHub Actions macOS runners, CI services such as Codemagic, or a hosted Mac from MacStadium or AWS EC2 Mac. Choose an image with Xcode 26 and check cost and time limits before provisioning. A hosted Mac with graphical access can use Xcode's Organizer. Headless CI needs signing assets supplied through the service's secrets mechanism.

1. In Apple Developer, register the unique bundle ID. In App Store Connect create an app record for that bundle ID. For manual CI signing, create an Apple Distribution certificate with its private key and an App Store Connect provisioning profile for the same app and team. Upload the encrypted certificate and profile through your provider's signing feature. Set Meta build values through protected configuration. Keep workflows that use signing secrets on trusted branch or tag events.
2. Check out the branch on the macOS build host. From the repository root, confirm SDK availability and resolve packages:

   ```bash
   xcodebuild -version
   xcodebuild -showsdks
   xcodebuild -resolvePackageDependencies -project ClaudeVision/ios/ClaudeVision.xcodeproj -scheme ClaudeVision
   ```

3. For a graphical Mac, configure signing as above with the paid team, select **Any iOS Device (arm64)**, then choose **Product → Archive**. In Organizer select **Distribute App → App Store Connect → Upload**. For CI, set `TEAM_ID`, `BUNDLE_ID`, `PROFILE_NAME` and the two Meta settings through protected variables, import the distribution identity and install the profile first, then archive:

   ```bash
   set +x
   xcodebuild -project ClaudeVision/ios/ClaudeVision.xcodeproj \
     -scheme ClaudeVision -configuration Release -destination 'generic/platform=iOS' \
     -archivePath "$PWD/build/ClaudeVision.xcarchive" \
     DEVELOPMENT_TEAM="$TEAM_ID" PRODUCT_BUNDLE_IDENTIFIER="$BUNDLE_ID" \
     CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY='Apple Distribution' \
     PROVISIONING_PROFILE_SPECIFIER="$PROFILE_NAME" \
     VISIONCORE_META_APP_ID="$VISIONCORE_META_APP_ID" \
     VISIONCORE_META_CLIENT_TOKEN="$VISIONCORE_META_CLIENT_TOKEN" archive
   ```

   Use the CI provider's App Store Connect publishing step with an App Store Connect API key, or use `xcodebuild -exportArchive -archivePath build/ClaudeVision.xcarchive -exportPath build/export -exportOptionsPlist ExportOptions.plist`. For Xcode 26, configure the export plist with `method=app-store-connect`, `destination=upload`, the team ID, manual signing and the bundle-ID-to-profile mapping, then supply App Store Connect authentication via the CI secret integration. Keep logs and archives private and redact build settings if sharing diagnostics.
4. Wait for App Store Connect to process the build and complete export-compliance details. In **TestFlight**, add the build to an internal tester group, add your Apple account as a tester, and accept the invitation in the TestFlight iPhone app. External testing can require Beta App Review.
5. For a small known device group, paid teams can instead register device UDIDs and export an ad hoc archive signed by a profile covering those devices. Use Apple Configurator on a Mac or an authorized MDM distribution service. TestFlight is the simpler supported option when the phone has no physical access to the build host.

References: [Apple distribution](https://developer.apple.com/documentation/xcode/distributing-your-app-for-beta-testing-and-releases), [TestFlight](https://developer.apple.com/testflight/), [GitHub macOS runners](https://docs.github.com/en/actions/using-github-hosted-runners/about-github-hosted-runners), [Codemagic iOS signing](https://docs.codemagic.io/flutter-code-signing/ios-code-signing/), [AWS EC2 Mac](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/ec2-mac-instances.html).
