# Jyotish Studio downloads

Windows and Android installers are available from **[Releases](https://github.com/BC-works/JS-downloads/releases)**.

- **Windows 10/11 x64** can use the [3.13.13 installer](https://github.com/BC-works/JS-downloads/releases/download/v3.13.13/Jyotish-Studio-Setup-3.13.13.exe). It runs with a standard user account and retains the existing Jyotish Studio Offline profile.
- **Jyotish Studio for Android 8.0+** (Human Design preview) has a [1.3.6 APK](https://github.com/BC-works/JS-downloads/releases/download/android-hd-1.3.6/Jyotish-Studio.apk). Expand **Upagrahas** below the planetary positions and check **Show on chart** to display Gulika (Gk) and Mandi (Md).
- **Jyotish Studio Next for Android 8.0+** uses the [3.13.2 APK](https://github.com/BC-works/JS-downloads/releases/download/v3.13.2/Jyotish-Studio-Next-Android.apk). Install it over Jyotish Studio Next to keep the app’s existing data. Use an up-to-date Android System WebView.

On Windows and Android preview, parentheses indicate retrograde motion. Jupiter appears as **(Ju)** when retrograde. Direct Uranus appears as **[Ur]** and retrograde Uranus as **(Ur)**. In crowded houses, smaller labels fit around the main planets. Read the positions of Gulika and Mandi from 0° at the left edge of the box to 30° at the right.

**Import Jagannatha Hora charts on Windows**

Open **Chart Library → Import .jhd…** to find personal charts in your Windows VirtualStore. You can also choose a folder or select several files. Review the dates and destination group before importing. Jyotish Studio skips duplicates and leaves the original files intact.

**Windows updates**

From version 3.13.5, choose **Help → App updates** or wait for the automatic check at launch and every six hours. Review the notes, download the update and choose **Restart to install**.

On Windows version 3.13.4 or earlier, close Jyotish Studio and run the 3.13.13 installer once under the same Windows account. Leave the previous installation in place to keep your Chart Library, History, research subjects and settings.

**Optional Human Design**
Open **App settings → Charts and transits** and enable **Human Design**. Its tab appears beside Dashas. Select the Incarnation Cross, gates, channels or planetary values for offline explanations. Select one of the four arrows beside the Head and Ajna to explore Digestion, Environment, Perspective or Motivation. Expand **Four transformations** below the BodyGraph to compare your readings and see your Variable code.

The nine centers sit over a human silhouette. Select a gate to see a teal ring on the BodyGraph and the same color on its reading. Choosing another gate moves the highlight. Each of the 64 gates and 36 channels describes a pattern you might notice in your own experience. **How to use it** offers a practical way to explore that pattern, followed by a question for reflection.

**Android updates**

Choose the APK for the app you already have. The preview and Jyotish Studio Next keep separate libraries. Leave the app installed to keep your data.

In preview 1.2.0 or later, choose **⋮ → Check for updates**. For preview 1.1, install the 1.3.6 APK over the existing app once. Android asks for confirmation before installing.

The world atlas and calculations work offline, including charts back to 2000 BCE and Lahiri Transit search through 2026 CE. Public-person lookup needs internet. Saved Charts and History stay on the device.

Source is in the owner’s private `BC-works/jyotish` repository. This public repository holds release metadata and installer downloads, never private keys, tokens or personal charts. Windows 3.13.5 and later verify signed metadata at `updates/windows.json` and the downloaded installer hashes. The legacy combined feed stays at `updates/latest.json`. The Android Human Design preview uses `updates/android-hd.json`. SHA256SUMS accompanies each release.

In **Research Lab → Eclipse**, choose a subject in the left sidebar or select **Lab home** to start one. **Resume** returns you to the last subject you opened. The active subject’s topics appear below the subject list. Switch between subjects without losing your chart selection or unfinished question during the session.

To collect a new group in JyotishGPT, describe the people and data you want. Review an example before collection and check the coverage report before saving the subject. Supported Wikidata groups work without a key. For other published registers, you can choose an OpenAI model and enter your own API key in JyotishGPT settings. Windows encrypts the key for your account. The model picker loads the OpenAI model IDs available to that key and lets you refresh the list or enter an exact ID. Model calls and web search can incur provider charges.

The Windows installer has no Authenticode publisher certificate, so Windows may show a publisher/trust warning. Update metadata and downloaded installers are independently authenticated by the app.
