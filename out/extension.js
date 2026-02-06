"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.highlightBeat = highlightBeat;
exports.setBeatFile = setBeatFile;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
let beatCounterProvider;
let currentBeatDecorationType;
let beatFileUri;
let beatLineMap = new Map(); // beat number -> line number
function activate(context) {
    console.log('Beat Counter extension is now active');
    // Create decoration type for highlighting current beat
    currentBeatDecorationType = vscode.window.createTextEditorDecorationType({
        backgroundColor: new vscode.ThemeColor('editor.findMatchHighlightBackground'),
        border: '2px solid',
        borderColor: new vscode.ThemeColor('editor.findMatchBorder'),
        isWholeLine: true,
        overviewRulerColor: new vscode.ThemeColor('editorOverviewRuler.findMatchForeground'),
        overviewRulerLane: vscode.OverviewRulerLane.Center
    });
    // Create status bar item
    const statusBarItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
    statusBarItem.command = 'beatCounter.showPanel';
    statusBarItem.text = '$(play) Beat: 0';
    statusBarItem.tooltip = 'Click to focus Beat Counter panel';
    statusBarItem.show();
    context.subscriptions.push(statusBarItem);
    // Register the webview provider for the sidebar
    beatCounterProvider = new BeatCounterViewProvider(context.extensionUri, statusBarItem, context);
    context.subscriptions.push(vscode.window.registerWebviewViewProvider('beatCounterView', beatCounterProvider));
    // Register commands
    context.subscriptions.push(vscode.commands.registerCommand('beatCounter.showPanel', () => {
        vscode.commands.executeCommand('beatCounterView.focus');
    }), vscode.commands.registerCommand('beatCounter.openFile', async () => {
        const fileUri = await vscode.window.showOpenDialog({
            canSelectMany: false,
            filters: {
                'Audio Files': ['mp3', 'wav', 'ogg', 'm4a'],
                'All Files': ['*']
            },
            title: 'Select Audio File'
        });
        if (fileUri && fileUri[0]) {
            beatCounterProvider?.loadAudioFile(fileUri[0]);
        }
    }), vscode.commands.registerCommand('beatCounter.play', () => {
        beatCounterProvider?.play();
    }), vscode.commands.registerCommand('beatCounter.pause', () => {
        beatCounterProvider?.pause();
    }), vscode.commands.registerCommand('beatCounter.stop', () => {
        beatCounterProvider?.stop();
    }), vscode.commands.registerCommand('beatCounter.setBPM', async () => {
        const bpmInput = await vscode.window.showInputBox({
            prompt: 'Enter BPM (beats per minute)',
            value: beatCounterProvider?.getBPM().toString() || '128',
            validateInput: (value) => {
                const num = parseFloat(value);
                if (isNaN(num) || num <= 0 || num > 999) {
                    return 'Please enter a valid BPM between 1 and 999';
                }
                return null;
            }
        });
        if (bpmInput) {
            beatCounterProvider?.setBPM(parseFloat(bpmInput));
        }
    }), vscode.commands.registerCommand('beatCounter.seekToBeat', async () => {
        const beatInput = await vscode.window.showInputBox({
            prompt: 'Enter beat number to seek to',
            value: '0',
            validateInput: (value) => {
                const num = parseInt(value);
                if (isNaN(num) || num < 0) {
                    return 'Please enter a valid beat number (0 or greater)';
                }
                return null;
            }
        });
        if (beatInput) {
            beatCounterProvider?.seekToBeat(parseInt(beatInput));
        }
    }), vscode.commands.registerCommand('beatCounter.createBeatFile', async () => {
        await createBeatFile();
    }), vscode.commands.registerCommand('beatCounter.addBeatMarker', () => {
        const beat = beatCounterProvider?.getCurrentBeat() || 0;
        addBeatMarkerToFile(beat);
    }), vscode.commands.registerCommand('beatCounter.goToBeat', (beat) => {
        beatCounterProvider?.seekToBeat(beat);
    }));
    // Listen for editor changes to update beat highlighting
    context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(editor => {
        if (editor && beatFileUri && editor.document.uri.fsPath === beatFileUri.fsPath) {
            updateBeatLineMap(editor.document);
        }
    }), vscode.workspace.onDidChangeTextDocument(event => {
        if (beatFileUri && event.document.uri.fsPath === beatFileUri.fsPath) {
            updateBeatLineMap(event.document);
        }
    }));
}
async function createBeatFile() {
    const fileName = await vscode.window.showInputBox({
        prompt: 'Enter name for the beat script file (without extension)',
        value: 'Level_NewSong',
        validateInput: (value) => {
            if (!value || value.trim() === '') {
                return 'Please enter a valid file name';
            }
            return null;
        }
    });
    if (!fileName)
        return;
    const bpm = beatCounterProvider?.getBPM() || 128;
    const totalBeats = beatCounterProvider?.getTotalBeats() || 400;
    const content = generateBeatFileContent(fileName, bpm, totalBeats);
    // Create in workspace or prompt for location
    let targetUri;
    if (vscode.workspace.workspaceFolders && vscode.workspace.workspaceFolders.length > 0) {
        const workspaceFolder = vscode.workspace.workspaceFolders[0].uri;
        targetUri = vscode.Uri.joinPath(workspaceFolder, `${fileName}.cs`);
    }
    else {
        const saveUri = await vscode.window.showSaveDialog({
            defaultUri: vscode.Uri.file(`${fileName}.cs`),
            filters: {
                'C# Files': ['cs'],
                'All Files': ['*']
            }
        });
        targetUri = saveUri;
    }
    if (targetUri) {
        await vscode.workspace.fs.writeFile(targetUri, Buffer.from(content, 'utf8'));
        beatFileUri = targetUri;
        const document = await vscode.workspace.openTextDocument(targetUri);
        const editor = await vscode.window.showTextDocument(document, vscode.ViewColumn.One);
        updateBeatLineMap(document);
        vscode.window.showInformationMessage(`Beat file created: ${fileName}.cs`);
    }
}
function generateBeatFileContent(className, bpm, totalBeats) {
    let cases = '';
    // Generate case statements for every 8th beat as a starting template
    for (let beat = 0; beat <= totalBeats; beat += 8) {
        cases += `            case ${beat}:\n`;
        cases += `                // Beat ${beat} - ${formatBeatTime(beat, bpm)}\n`;
        cases += `                break;\n\n`;
    }
    return `// ${className} - BPM: ${bpm}
// Total beats: ${totalBeats} (${Math.floor(totalBeats * (60 / bpm) / 60)}:${Math.floor((totalBeats * (60 / bpm)) % 60).toString().padStart(2, '0')})

switch (beat)
{
    default:
        break;

${cases}}
`;
}
function formatBeatTime(beat, bpm) {
    const seconds = beat * (60 / bpm);
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}
async function addBeatMarkerToFile(beat) {
    if (!beatFileUri) {
        const result = await vscode.window.showWarningMessage('No beat file open. Create one first?', 'Create Beat File', 'Cancel');
        if (result === 'Create Beat File') {
            await createBeatFile();
        }
        return;
    }
    const document = await vscode.workspace.openTextDocument(beatFileUri);
    const editor = await vscode.window.showTextDocument(document, vscode.ViewColumn.One);
    // Find the switch statement and add a new case
    const text = document.getText();
    const switchMatch = text.match(/switch\s*\(\s*beat\s*\)\s*\{/);
    if (!switchMatch) {
        vscode.window.showErrorMessage('Could not find switch(beat) in the file');
        return;
    }
    // Check if this beat already exists
    const existingCaseRegex = new RegExp(`case\\s+${beat}\\s*:`);
    if (existingCaseRegex.test(text)) {
        // Jump to existing case
        const match = text.match(existingCaseRegex);
        if (match && match.index !== undefined) {
            const position = document.positionAt(match.index);
            editor.selection = new vscode.Selection(position, position);
            editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
        }
        return;
    }
    // Find where to insert the new case (maintain order)
    const caseRegex = /case\s+(\d+)\s*:/g;
    let insertPosition;
    let lastCaseBefore = -1;
    let match;
    while ((match = caseRegex.exec(text)) !== null) {
        const caseBeat = parseInt(match[1]);
        if (caseBeat < beat && caseBeat > lastCaseBefore) {
            lastCaseBefore = caseBeat;
            // Find the end of this case (next case or closing brace)
            const afterCase = text.substring(match.index);
            const breakMatch = afterCase.match(/break\s*;/);
            if (breakMatch && breakMatch.index !== undefined) {
                const breakEnd = match.index + breakMatch.index + breakMatch[0].length;
                insertPosition = document.positionAt(breakEnd);
            }
        }
    }
    if (!insertPosition) {
        // Insert after "default:" case
        const defaultMatch = text.match(/default\s*:\s*break\s*;/);
        if (defaultMatch && defaultMatch.index !== undefined) {
            insertPosition = document.positionAt(defaultMatch.index + defaultMatch[0].length);
        }
    }
    if (insertPosition) {
        const bpm = beatCounterProvider?.getBPM() || 128;
        const newCase = `\n\n            case ${beat}:\n                // Beat ${beat} - ${formatBeatTime(beat, bpm)}\n                break;`;
        await editor.edit(editBuilder => {
            editBuilder.insert(insertPosition, newCase);
        });
        // Update line map and jump to new case
        updateBeatLineMap(document);
        const newText = document.getText();
        const newCaseMatch = newText.match(new RegExp(`case\\s+${beat}\\s*:`));
        if (newCaseMatch && newCaseMatch.index !== undefined) {
            const position = document.positionAt(newCaseMatch.index);
            editor.selection = new vscode.Selection(position, position);
            editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
        }
    }
}
function updateBeatLineMap(document) {
    beatLineMap.clear();
    const text = document.getText();
    const caseRegex = /case\s+(\d+)\s*:/g;
    let match;
    while ((match = caseRegex.exec(text)) !== null) {
        const beat = parseInt(match[1]);
        const position = document.positionAt(match.index);
        beatLineMap.set(beat, position.line);
    }
}
function highlightBeat(beat) {
    if (!beatFileUri)
        return;
    const editor = vscode.window.visibleTextEditors.find(e => e.document.uri.fsPath === beatFileUri?.fsPath);
    if (!editor)
        return;
    // Find the closest beat that has a case statement
    let closestBeat = -1;
    for (const [caseBeat, line] of beatLineMap) {
        if (caseBeat <= beat && caseBeat > closestBeat) {
            closestBeat = caseBeat;
        }
    }
    if (closestBeat >= 0) {
        const line = beatLineMap.get(closestBeat);
        if (line !== undefined) {
            const range = new vscode.Range(line, 0, line, 1000);
            editor.setDecorations(currentBeatDecorationType, [range]);
            // Scroll to keep the highlighted line visible
            editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
        }
    }
    else {
        // Clear decorations if no matching beat
        editor.setDecorations(currentBeatDecorationType, []);
    }
}
function setBeatFile(uri) {
    beatFileUri = uri;
    vscode.workspace.openTextDocument(uri).then(doc => {
        updateBeatLineMap(doc);
    });
}
function deactivate() {
    if (currentBeatDecorationType) {
        currentBeatDecorationType.dispose();
    }
}
class BeatCounterViewProvider {
    _view;
    currentBPM = 128;
    currentBeat = 0;
    totalBeats = 400;
    statusBarItem;
    extensionUri;
    context;
    isPlaying = false;
    constructor(extensionUri, statusBarItem, context) {
        this.extensionUri = extensionUri;
        this.statusBarItem = statusBarItem;
        this.context = context;
        const config = vscode.workspace.getConfiguration('beatCounter');
        this.currentBPM = config.get('defaultBPM', 128);
    }
    resolveWebviewView(webviewView, context, _token) {
        this._view = webviewView;
        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.file('/')]
        };
        webviewView.webview.html = this.getWebviewContent();
        webviewView.webview.onDidReceiveMessage(message => {
            switch (message.command) {
                case 'beatUpdate':
                    this.currentBeat = message.beat;
                    this.isPlaying = message.playing;
                    this.updateStatusBar(message.beat, message.time, message.playing);
                    if (message.playing) {
                        highlightBeat(message.beat);
                    }
                    break;
                case 'requestFile':
                    vscode.commands.executeCommand('beatCounter.openFile');
                    break;
                case 'createBeatFile':
                    vscode.commands.executeCommand('beatCounter.createBeatFile');
                    break;
                case 'addBeatMarker':
                    vscode.commands.executeCommand('beatCounter.addBeatMarker');
                    break;
                case 'openBeatFile':
                    this.openBeatFile();
                    break;
                case 'totalBeatsUpdate':
                    this.totalBeats = message.totalBeats;
                    break;
                case 'log':
                    console.log('WebView:', message.text);
                    break;
                case 'error':
                    vscode.window.showErrorMessage('Beat Counter: ' + message.text);
                    break;
            }
        });
    }
    async openBeatFile() {
        const fileUri = await vscode.window.showOpenDialog({
            canSelectMany: false,
            filters: {
                'C# Files': ['cs'],
                'All Files': ['*']
            },
            title: 'Select Beat Script File'
        });
        if (fileUri && fileUri[0]) {
            setBeatFile(fileUri[0]);
            const document = await vscode.workspace.openTextDocument(fileUri[0]);
            await vscode.window.showTextDocument(document, vscode.ViewColumn.One);
            vscode.window.showInformationMessage('Beat file linked: ' + path.basename(fileUri[0].fsPath));
        }
    }
    updateStatusBar(beat, time, playing) {
        const minutes = Math.floor(time / 60);
        const seconds = Math.floor(time % 60);
        const icon = playing ? '$(debug-pause)' : '$(play)';
        this.statusBarItem.text = `${icon} Beat: ${beat} | ${minutes}:${seconds.toString().padStart(2, '0')} | ${this.currentBPM} BPM`;
    }
    async loadAudioFile(fileUri) {
        if (!this._view)
            return;
        try {
            // Read file as base64 to bypass webview security restrictions
            const fileData = await vscode.workspace.fs.readFile(fileUri);
            const base64 = Buffer.from(fileData).toString('base64');
            // Determine MIME type from extension
            const ext = path.extname(fileUri.fsPath).toLowerCase();
            const mimeTypes = {
                '.mp3': 'audio/mpeg',
                '.wav': 'audio/wav',
                '.ogg': 'audio/ogg',
                '.m4a': 'audio/mp4',
                '.flac': 'audio/flac'
            };
            const mimeType = mimeTypes[ext] || 'audio/mpeg';
            const dataUrl = `data:${mimeType};base64,${base64}`;
            this._view.webview.postMessage({
                command: 'loadFile',
                filePath: fileUri.fsPath,
                dataUrl: dataUrl
            });
        }
        catch (error) {
            vscode.window.showErrorMessage(`Failed to load audio file: ${error}`);
        }
    }
    play() {
        this._view?.webview.postMessage({ command: 'play' });
    }
    pause() {
        this._view?.webview.postMessage({ command: 'pause' });
    }
    stop() {
        this._view?.webview.postMessage({ command: 'stop' });
    }
    setBPM(bpm) {
        this.currentBPM = bpm;
        this._view?.webview.postMessage({ command: 'setBPM', bpm: bpm });
    }
    getBPM() {
        return this.currentBPM;
    }
    getTotalBeats() {
        return this.totalBeats;
    }
    seekToBeat(beat) {
        this._view?.webview.postMessage({ command: 'seekToBeat', beat: beat });
    }
    getCurrentBeat() {
        return this.currentBeat;
    }
    getWebviewContent() {
        return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Beat Counter</title>
    <style>
        * {
            box-sizing: border-box;
        }
        body {
            font-family: var(--vscode-font-family);
            background-color: var(--vscode-sideBar-background);
            color: var(--vscode-sideBar-foreground);
            padding: 10px;
            margin: 0;
            font-size: 13px;
        }
        h2 {
            margin: 0 0 10px 0;
            font-size: 14px;
            text-transform: uppercase;
            color: var(--vscode-sideBarSectionHeader-foreground);
        }
        .beat-display {
            text-align: center;
            padding: 8px;
            background: var(--vscode-input-background);
            border-radius: 4px;
            margin-bottom: 8px;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
        }
        .beat-number {
            font-size: 1.8em;
            font-weight: bold;
            color: var(--vscode-textLink-foreground);
            font-family: monospace;
            line-height: 1;
        }
        .time-display {
            font-size: 0.9em;
            font-family: monospace;
            color: var(--vscode-descriptionForeground);
        }
        .section {
            margin-bottom: 15px;
        }
        .controls {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 5px;
            margin-bottom: 10px;
        }
        button {
            padding: 6px 10px;
            font-size: 12px;
            cursor: pointer;
            background: var(--vscode-button-background);
            color: var(--vscode-button-foreground);
            border: none;
            border-radius: 3px;
        }
        button:hover {
            background: var(--vscode-button-hoverBackground);
        }
        button:disabled {
            opacity: 0.5;
            cursor: not-allowed;
        }
        button.secondary {
            background: var(--vscode-button-secondaryBackground);
            color: var(--vscode-button-secondaryForeground);
        }
        button.secondary:hover {
            background: var(--vscode-button-secondaryHoverBackground);
        }
        button.full-width {
            grid-column: 1 / -1;
        }
        .setting-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            margin-bottom: 8px;
        }
        label {
            font-size: 12px;
        }
        input[type="number"] {
            padding: 4px 6px;
            width: 70px;
            background: var(--vscode-input-background);
            color: var(--vscode-input-foreground);
            border: 1px solid var(--vscode-input-border);
            border-radius: 3px;
            font-size: 12px;
        }
        input[type="range"] {
            width: 80px;
        }
        .file-info {
            background: var(--vscode-input-background);
            padding: 8px;
            border-radius: 3px;
            margin-bottom: 10px;
            word-break: break-all;
            font-size: 11px;
        }
        .progress-container {
            margin-bottom: 10px;
        }
        .progress-bar {
            width: 100%;
            height: 12px;
            background: var(--vscode-input-background);
            border-radius: 3px;
            cursor: pointer;
            position: relative;
        }
        .progress-fill {
            height: 100%;
            background: var(--vscode-progressBar-background);
            border-radius: 3px;
            width: 0%;
            transition: width 0.1s linear;
            pointer-events: none;
        }
        .beat-tooltip {
            position: absolute;
            bottom: 20px;
            background: var(--vscode-editorWidget-background);
            border: 1px solid var(--vscode-editorWidget-border);
            padding: 4px 8px;
            border-radius: 3px;
            font-size: 11px;
            font-family: monospace;
            white-space: nowrap;
            pointer-events: none;
            transform: translateX(-50%);
            display: none;
            z-index: 100;
        }
        .progress-bar:hover .beat-tooltip {
            display: block;
        }
        .volume-control {
            display: flex;
            align-items: center;
            gap: 5px;
        }
        .volume-control span {
            width: 35px;
            text-align: right;
            font-size: 11px;
        }
        .status {
            text-align: center;
            padding: 4px;
            margin-bottom: 8px;
            border-radius: 3px;
            font-size: 11px;
        }
        .status.error {
            background: var(--vscode-inputValidation-errorBackground);
            border: 1px solid var(--vscode-inputValidation-errorBorder);
        }
        .status.success {
            background: var(--vscode-inputValidation-infoBackground);
            border: 1px solid var(--vscode-inputValidation-infoBorder);
        }
        .seek-row {
            display: flex;
            gap: 5px;
            margin-top: 8px;
        }
        .seek-row input {
            flex: 1;
        }
        .divider {
            height: 1px;
            background: var(--vscode-sideBarSectionHeader-border);
            margin: 15px 0;
        }
        .shortcut-hint {
            font-size: 10px;
            color: var(--vscode-descriptionForeground);
            margin-top: 5px;
        }
    </style>
</head>
<body>
    <div id="statusMessage" class="status" style="display: none;"></div>

    <div class="beat-display" id="beatDisplay">
        <div class="beat-number" id="beatNumber">0</div>
        <div class="time-display" id="timeDisplay">0:00 / 0:00</div>
    </div>

    <div class="progress-container">
        <div class="progress-bar" id="progressBar">
            <div class="progress-fill" id="progressFill"></div>
            <div class="beat-tooltip" id="beatTooltip">Beat 0</div>
        </div>
    </div>

    <div class="section">
        <div class="controls">
            <button id="playPauseBtn" disabled>Play</button>
            <button id="openFileBtn" class="secondary">Open Audio</button>
        </div>
    </div>

    <div class="divider"></div>

    <h2>Settings</h2>
    <div class="section">
        <div class="setting-row">
            <label>BPM:</label>
            <input type="number" id="bpmInput" value="${this.currentBPM}" min="1" max="999" step="0.1">
        </div>
        <div class="setting-row">
            <label>Offset (ms):</label>
            <input type="number" id="offsetInput" value="0" min="-5000" max="5000" step="10">
        </div>
        <div class="setting-row">
            <label>Volume:</label>
            <div class="volume-control">
                <input type="range" id="volumeSlider" min="0" max="1" step="0.1" value="1">
                <span id="volumeDisplay">100%</span>
            </div>
        </div>
        <div class="seek-row">
            <input type="number" id="seekBeatInput" value="0" min="0" placeholder="Beat #">
            <button id="seekBtn">Seek</button>
        </div>
    </div>

    <div class="divider"></div>

    <div class="file-info" id="fileInfo">
        <strong>No audio loaded</strong><br>
        Click "Open Audio File" to start
    </div>

    <audio id="audioPlayer"></audio>

    <script>
        const vscode = acquireVsCodeApi();

        const audioPlayer = document.getElementById('audioPlayer');
        const beatNumber = document.getElementById('beatNumber');
        const timeDisplay = document.getElementById('timeDisplay');
        const beatDisplay = document.getElementById('beatDisplay');
        const progressBar = document.getElementById('progressBar');
        const progressFill = document.getElementById('progressFill');
        const fileInfo = document.getElementById('fileInfo');
        const statusMessage = document.getElementById('statusMessage');
        const addBeatNum = document.getElementById('addBeatNum');

        const openFileBtn = document.getElementById('openFileBtn');
        const playPauseBtn = document.getElementById('playPauseBtn');
        const seekBtn = document.getElementById('seekBtn');
        const createBeatFileBtn = document.getElementById('createBeatFileBtn');
        const openBeatFileBtn = document.getElementById('openBeatFileBtn');
        const addBeatBtn = document.getElementById('addBeatBtn');

        const bpmInput = document.getElementById('bpmInput');
        const offsetInput = document.getElementById('offsetInput');
        const seekBeatInput = document.getElementById('seekBeatInput');
        const volumeSlider = document.getElementById('volumeSlider');
        const volumeDisplay = document.getElementById('volumeDisplay');

        let currentBPM = ${this.currentBPM};
        let beatOffset = 0;
        let currentFilePath = '';
        let updateInterval = null;
        let lastBeat = -1;
        let audioLoaded = false;

        function showStatus(message, isError = false) {
            statusMessage.textContent = message;
            statusMessage.className = 'status ' + (isError ? 'error' : 'success');
            statusMessage.style.display = 'block';
            setTimeout(() => {
                statusMessage.style.display = 'none';
            }, 3000);
        }

        function getBeatTime() {
            return 60 / currentBPM;
        }

        function getCurrentBeat() {
            if (!audioPlayer.src || audioPlayer.currentTime === 0) return 0;
            const adjustedTime = audioPlayer.currentTime - (beatOffset / 1000);
            return Math.max(0, Math.floor(adjustedTime / getBeatTime()));
        }

        function getTotalBeats() {
            if (!audioPlayer.duration) return 0;
            return Math.floor(audioPlayer.duration / getBeatTime());
        }

        function formatTime(seconds) {
            const mins = Math.floor(seconds / 60);
            const secs = Math.floor(seconds % 60);
            return mins + ':' + secs.toString().padStart(2, '0');
        }

        function updateDisplay() {
            const beat = getCurrentBeat();
            const currentTime = audioPlayer.currentTime || 0;
            const duration = audioPlayer.duration || 0;

            beatNumber.textContent = beat;
            addBeatNum.textContent = beat;
            timeDisplay.textContent = formatTime(currentTime) + ' / ' + formatTime(duration);

            if (duration > 0) {
                progressFill.style.width = (currentTime / duration * 100) + '%';
            }

            lastBeat = beat;

            // Send update to extension
            vscode.postMessage({
                command: 'beatUpdate',
                beat: beat,
                time: currentTime,
                playing: !audioPlayer.paused
            });
        }

        function enableControls(enabled) {
            playPauseBtn.disabled = !enabled;
            addBeatBtn.disabled = !enabled;
            audioLoaded = enabled;
        }

        function updatePlayPauseButton() {
            playPauseBtn.textContent = audioPlayer.paused ? 'Play' : 'Pause';
        }

        function startUpdateLoop() {
            if (updateInterval) clearInterval(updateInterval);
            updateInterval = setInterval(updateDisplay, 50);
        }

        function stopUpdateLoop() {
            if (updateInterval) {
                clearInterval(updateInterval);
                updateInterval = null;
            }
        }

        // Event listeners
        openFileBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'requestFile' });
        });

        playPauseBtn.addEventListener('click', () => {
            if (audioPlayer.paused) {
                audioPlayer.play().catch(err => {
                    showStatus('Error: ' + err.message, true);
                });
                startUpdateLoop();
            } else {
                audioPlayer.pause();
            }
            updatePlayPauseButton();
        });

        seekBtn.addEventListener('click', () => {
            const targetBeat = parseInt(seekBeatInput.value) || 0;
            const targetTime = targetBeat * getBeatTime() + (beatOffset / 1000);
            audioPlayer.currentTime = Math.max(0, targetTime);
            updateDisplay();
        });

        createBeatFileBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'createBeatFile' });
        });

        openBeatFileBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'openBeatFile' });
        });

        addBeatBtn.addEventListener('click', () => {
            vscode.postMessage({ command: 'addBeatMarker' });
        });

        bpmInput.addEventListener('change', () => {
            currentBPM = parseFloat(bpmInput.value) || 128;
            updateDisplay();
            // Update total beats
            vscode.postMessage({
                command: 'totalBeatsUpdate',
                totalBeats: getTotalBeats()
            });
        });

        offsetInput.addEventListener('change', () => {
            beatOffset = parseFloat(offsetInput.value) || 0;
            updateDisplay();
        });

        volumeSlider.addEventListener('input', () => {
            audioPlayer.volume = volumeSlider.value;
            volumeDisplay.textContent = Math.round(volumeSlider.value * 100) + '%';
        });

        progressBar.addEventListener('click', (e) => {
            if (!audioPlayer.duration) return;
            const rect = progressBar.getBoundingClientRect();
            const percent = (e.clientX - rect.left) / rect.width;
            audioPlayer.currentTime = percent * audioPlayer.duration;
            updateDisplay();
        });

        const beatTooltip = document.getElementById('beatTooltip');
        progressBar.addEventListener('mousemove', (e) => {
            if (!audioPlayer.duration) {
                beatTooltip.style.display = 'none';
                return;
            }
            const rect = progressBar.getBoundingClientRect();
            const percent = (e.clientX - rect.left) / rect.width;
            const hoverTime = percent * audioPlayer.duration;
            const hoverBeat = Math.floor(hoverTime / getBeatTime());
            const mins = Math.floor(hoverTime / 60);
            const secs = Math.floor(hoverTime % 60);

            beatTooltip.textContent = 'Beat ' + hoverBeat + ' (' + mins + ':' + secs.toString().padStart(2, '0') + ')';
            beatTooltip.style.left = (e.clientX - rect.left) + 'px';
            beatTooltip.style.display = 'block';
        });

        progressBar.addEventListener('mouseleave', () => {
            beatTooltip.style.display = 'none';
        });

        audioPlayer.addEventListener('loadedmetadata', () => {
            enableControls(true);
            updateDisplay();
            showStatus('Audio loaded!');
            vscode.postMessage({
                command: 'totalBeatsUpdate',
                totalBeats: getTotalBeats()
            });
        });

        audioPlayer.addEventListener('canplaythrough', () => {
            enableControls(true);
        });

        audioPlayer.addEventListener('error', (e) => {
            const errorMessages = {
                1: 'Aborted',
                2: 'Network error',
                3: 'Decode error',
                4: 'Not supported'
            };
            const code = audioPlayer.error ? audioPlayer.error.code : 0;
            const msg = errorMessages[code] || 'Unknown error';
            showStatus('Error: ' + msg, true);
        });

        audioPlayer.addEventListener('ended', () => {
            stopUpdateLoop();
            updateDisplay();
            updatePlayPauseButton();
        });

        audioPlayer.addEventListener('play', () => {
            startUpdateLoop();
            updatePlayPauseButton();
        });

        audioPlayer.addEventListener('pause', () => {
            updateDisplay();
            updatePlayPauseButton();
        });

        // Handle messages from extension
        window.addEventListener('message', event => {
            const message = event.data;

            switch (message.command) {
                case 'loadFile':
                    audioPlayer.src = message.dataUrl;
                    audioPlayer.load();
                    currentFilePath = message.filePath;
                    const fileName = message.filePath.split(/[\\\\/]/).pop();
                    fileInfo.innerHTML = '<strong>' + fileName + '</strong><br><small>' + message.filePath + '</small>';
                    showStatus('Loading...');
                    break;

                case 'play':
                    audioPlayer.play().catch(err => {
                        showStatus('Error: ' + err.message, true);
                    });
                    break;

                case 'pause':
                    audioPlayer.pause();
                    break;

                case 'stop':
                    audioPlayer.pause();
                    audioPlayer.currentTime = 0;
                    updateDisplay();
                    break;

                case 'setBPM':
                    currentBPM = message.bpm;
                    bpmInput.value = message.bpm;
                    updateDisplay();
                    break;

                case 'seekToBeat':
                    const targetTime = message.beat * getBeatTime() + (beatOffset / 1000);
                    audioPlayer.currentTime = Math.max(0, targetTime);
                    updateDisplay();
                    break;
            }
        });

        // Initial update
        updateDisplay();
    </script>
</body>
</html>`;
    }
}
//# sourceMappingURL=extension.js.map