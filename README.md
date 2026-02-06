# Beat Counter - VS Code Extension

A VS Code extension to help with rhythm-based level scripting. Play MP3 files and track beat numbers in sync with your level scripts.

## Features

- Play MP3, WAV, OGG, and M4A audio files
- Real-time beat counter based on configurable BPM
- Visual beat markers on the timeline
- Seek to specific beats
- Insert case statements at the current beat
- Status bar showing current beat and time
- Beat offset adjustment for fine-tuning sync

## Usage

### Opening the Extension

1. Press `Ctrl+Shift+P` to open the command palette
2. Type "Beat Counter: Show Control Panel"
3. The control panel will open in a side panel

### Loading Audio

1. Click "Open File" in the control panel, OR
2. Use command "Beat Counter: Open Audio File"

### Setting BPM

The default BPM is 128 (matching most of your level scripts like `SetBeatTime(128)`).

1. Enter the BPM in the settings panel, OR
2. Use command "Beat Counter: Set BPM"

### Keyboard Shortcuts

- `Ctrl+Alt+P` - Play
- `Ctrl+Alt+Space` - Pause
- `Ctrl+Alt+B` - Insert case statement at current beat position

### Inserting Beat Cases

While editing your level script:
1. Position your cursor where you want to insert a new case
2. Press `Ctrl+Alt+B` or use "Beat Counter: Insert Case at Current Beat"
3. A case statement will be inserted with the current beat number:

```csharp
case 127:
    // TODO: Add spawn logic for beat 127
    break;
```

## Configuration

In VS Code settings (`Ctrl+,`), search for "Beat Counter":

- `beatCounter.defaultBPM`: Default BPM for new audio files (default: 128)
- `beatCounter.beatOffset`: Offset in milliseconds for beat alignment (default: 0)

## Tips for Level Scripting

1. Load your level's music file
2. Set the BPM to match your `SetBeatTime()` call (e.g., 128 BPM)
3. Play the music and watch the beat counter
4. When you hear a moment where you want to spawn enemies or change something, note the beat number
5. Use `Ctrl+Alt+B` to insert a case statement, or manually add it to your switch statement
6. Use the offset setting if the beats don't quite line up with the music

## Installation

### From Source

1. Navigate to the extension folder:
   ```
   cd e:/beat-counter-vscode
   ```

2. Install dependencies:
   ```
   npm install
   ```

3. Compile the extension:
   ```
   npm run compile
   ```

4. Install the extension in VS Code:
   - Press `F5` to run in debug mode, OR
   - Copy the folder to your VS Code extensions folder:
     - Windows: `%USERPROFILE%\.vscode\extensions\beat-counter`
     - macOS: `~/.vscode/extensions/beat-counter`
     - Linux: `~/.vscode/extensions/beat-counter`

### Creating a VSIX Package

```
npm install -g @vscode/vsce
vsce package
```

Then install the generated `.vsix` file via VS Code's "Install from VSIX" option.

## Matching Your Level Scripts

Your level scripts use `SetBeatTime(128)` which means 128 BPM. The beat time is calculated as:
```
beatTime = 60 / BPM = 60 / 128 = 0.46875 seconds per beat
```

This extension uses the same formula, so beat numbers will match your game's `Spawn(int beat)` parameter.
