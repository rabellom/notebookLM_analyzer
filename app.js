// Initialize Lucide icons on DOM Load
document.addEventListener("DOMContentLoaded", () => {
    lucide.createIcons();
    initApp();
});

// Configure PDF.js Worker
if (window.pdfjsLib) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.4.120/pdf.worker.min.js';
}

// State Management
let filesQueue = [];
let activeFileId = null;
let currentSplitParts = [];

// DOM Elements
const dropZone = document.getElementById("drop-zone");
const fileInput = document.getElementById("file-input");
const queueList = document.getElementById("queue-list");
const queueCountBadge = document.getElementById("queue-count");
const noSelectionCard = document.getElementById("no-selection-card");
const analysisDashboard = document.getElementById("analysis-dashboard");

// Dashboard DOM Elements
const dbFileExt = document.getElementById("dashboard-file-ext");
const dbFileName = document.getElementById("dashboard-file-name");
const btnRemoveSelected = document.getElementById("btn-remove-selected");
const healthCircle = document.getElementById("health-circle");
const healthPercentage = document.getElementById("health-percentage");
const healthDescription = document.getElementById("health-description");
const currentWordCount = document.getElementById("current-word-count");
const maxWordLimit = document.getElementById("max-word-limit");
const wordProgressBar = document.getElementById("word-progress-bar");
const wordStatusText = document.getElementById("word-status-text");
const wordPercentageText = document.getElementById("word-percentage-text");
const wordDescription = document.getElementById("word-description");

// Checklist DOM Elements
const chkSize = document.getElementById("chk-size");
const chkWords = document.getElementById("chk-words");
const chkEncoding = document.getElementById("chk-encoding");
const chkOcr = document.getElementById("chk-ocr");
const chkFormat = document.getElementById("chk-format");

// Split Config DOM Elements
const wordLimitSlider = document.getElementById("word-limit-slider");
const wordLimitVal = document.getElementById("word-limit-val");
const splitStrategy = document.getElementById("split-strategy");
const outputFormat = document.getElementById("output-format");
const addHeaderInfo = document.getElementById("add-header-info");
const splitSummaryText = document.getElementById("split-summary-text");
const btnExecuteSplit = document.getElementById("btn-execute-split");
const btnDownloadZip = document.getElementById("btn-download-zip");
const splitResultsList = document.getElementById("split-results-list");

// Progress Modal DOM Elements
const progressOverlay = document.getElementById("progress-overlay");
const progressTitle = document.getElementById("progress-title");
const progressSubtitle = document.getElementById("progress-subtitle");
const progressBarFill = document.getElementById("progress-bar-fill");
const progressPercentage = document.getElementById("progress-percentage");
const progressStatusText = document.getElementById("progress-status-text");

// Preview Drawer DOM Elements
const previewDrawer = document.getElementById("preview-drawer");
const previewHeader = document.getElementById("preview-header");
const previewToggleIcon = document.getElementById("preview-toggle-icon");
const previewContent = document.getElementById("preview-content");
const previewText = document.getElementById("preview-text");
const lineNumbers = document.getElementById("line-numbers");
const btnToggleWrap = document.getElementById("btn-toggle-wrap");
const previewStatsText = document.getElementById("preview-stats");

// Initialize Event Listeners
function initApp() {
    // Drag & Drop
    ['dragenter', 'dragover'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            dropZone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropZone.addEventListener(eventName, (e) => {
            e.preventDefault();
            dropZone.classList.remove('dragover');
        }, false);
    });

    dropZone.addEventListener('drop', handleDrop, false);
    fileInput.addEventListener('change', handleFileSelect, false);

    // Split Inputs
    wordLimitSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        wordLimitVal.textContent = val.toLocaleString('pt-BR');
        // Re-analyze splitting recommendation if active file
        if (activeFileId) {
            updateSplitRecommendation();
        }
    });

    wordLimitSlider.addEventListener('change', () => {
        if (activeFileId) {
            updateSplitRecommendation();
        }
    });

    splitStrategy.addEventListener('change', () => {
        if (activeFileId) {
            updateSplitRecommendation();
        }
    });

    outputFormat.addEventListener('change', () => {
        if (activeFileId && currentSplitParts.length > 0) {
            executeSplitting();
        }
    });

    addHeaderInfo.addEventListener('change', () => {
        if (activeFileId && currentSplitParts.length > 0) {
            // Re-run split to update preview & files
            executeSplitting();
        }
    });

    // Remove file button
    btnRemoveSelected.addEventListener('click', () => {
        if (activeFileId) {
            removeFile(activeFileId);
        }
    });

    // Toggle Preview Drawer
    previewHeader.addEventListener('click', togglePreviewDrawer);

    // Toggle Word Wrap
    btnToggleWrap.addEventListener('click', () => {
        const isWrapped = previewText.classList.toggle('text-wrap');
        btnToggleWrap.innerHTML = isWrapped 
            ? '<i data-lucide="wrap-text"></i> Quebra Automática: Sim' 
            : '<i data-lucide="wrap-text"></i> Quebra Automática: Não';
        lucide.createIcons();
    });

    // Execute split
    btnExecuteSplit.addEventListener('click', executeSplitting);
    
    // Download ZIP
    btnDownloadZip.addEventListener('click', downloadAllAsZip);
}

// --- File Handling ---

function handleDrop(e) {
    const dt = e.dataTransfer;
    const files = dt.files;
    handleFiles(files);
}

function handleFileSelect(e) {
    const files = e.target.files;
    handleFiles(files);
}

function handleFiles(files) {
    if (files.length === 0) return;
    
    Array.from(files).forEach(file => {
        const fileId = 'file_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
        const fileExt = file.name.split('.').pop().toLowerCase();
        
        // Allowed extensions check
        if (!['txt', 'md', 'pdf', 'docx'].includes(fileExt)) {
            alert(`Tipo de arquivo não suportado: .${fileExt}. Envie arquivos TXT, MD, PDF ou DOCX.`);
            return;
        }

        const newFileRecord = {
            id: fileId,
            fileObject: file,
            name: file.name,
            size: file.size,
            ext: fileExt,
            status: 'loading', // 'loading', 'ready', 'error'
            contentText: '',
            wordCount: 0,
            healthScore: 100,
            checks: {},
            splitParts: []
        };

        filesQueue.push(newFileRecord);
        renderQueue();
        processFile(newFileRecord);
    });
}

async function processFile(fileRecord) {
    try {
        let extractedText = "";

        if (fileRecord.ext === 'txt' || fileRecord.ext === 'md') {
            extractedText = await readTextFile(fileRecord.fileObject);
        } else if (fileRecord.ext === 'pdf') {
            const arrayBuffer = await readFileAsArrayBuffer(fileRecord.fileObject);
            extractedText = await extractTextFromPDF(arrayBuffer);
        } else if (fileRecord.ext === 'docx') {
            const arrayBuffer = await readFileAsArrayBuffer(fileRecord.fileObject);
            extractedText = await extractTextFromDocx(arrayBuffer);
        }

        fileRecord.contentText = extractedText;
        fileRecord.wordCount = getWordCount(extractedText);
        
        // Analyze conditions
        analyzeFileConditions(fileRecord);
        
        fileRecord.status = 'ready';
    } catch (error) {
        console.error("Erro ao processar arquivo:", error);
        fileRecord.status = 'error';
        fileRecord.errorMsg = error.message || 'Falha ao ler o conteúdo do arquivo.';
    }

    renderQueue();
    // If it is the only file or no file is active, select it
    if (!activeFileId && filesQueue.length > 0) {
        selectFile(fileRecord.id);
    } else if (activeFileId === fileRecord.id) {
        selectFile(fileRecord.id); // Refresh if it was already selected
    }
}

// File Readers using Promises

function readTextFile(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (err) => reject(new Error("Falha ao ler arquivo de texto."));
        reader.readAsText(file);
    });
}

function readFileAsArrayBuffer(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (err) => reject(new Error("Falha ao carregar binário do arquivo."));
        reader.readAsArrayBuffer(file);
    });
}

// Extraction Functions for PDF/DOCX

async function extractTextFromPDF(arrayBuffer) {
    try {
        const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
        const pdf = await loadingTask.promise;
        let fullText = "";
        
        for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            
            // Reconstruct text based on coordinates slightly to make paragraphs
            let lastY = -1;
            let pageText = "";
            
            for (const item of textContent.items) {
                if (lastY !== -1 && Math.abs(item.transform[5] - lastY) > 12) {
                    pageText += "\n";
                }
                pageText += item.str + " ";
                lastY = item.transform[5];
            }
            
            fullText += pageText + "\n\n";
        }
        
        if (!fullText.trim()) {
            throw new Error("O PDF parece estar vazio ou é baseado em imagem sem OCR.");
        }
        
        return fullText;
    } catch (e) {
        throw new Error("Erro na extração do PDF: " + e.message);
    }
}

async function extractTextFromDocx(arrayBuffer) {
    try {
        const result = await mammoth.extractRawText({ arrayBuffer: arrayBuffer });
        if (result.messages && result.messages.length > 0) {
            console.log("Mammoth messages:", result.messages);
        }
        if (!result.value.trim()) {
            throw new Error("O documento Word (.docx) está vazio.");
        }
        return result.value;
    } catch (e) {
        throw new Error("Erro na extração do DOCX: " + e.message);
    }
}

// Utility: Word Count Helper
function getWordCount(text) {
    if (!text) return 0;
    const cleanText = text.trim();
    if (!cleanText) return 0;
    return cleanText.split(/\s+/).length;
}

// --- Quality Analysis Engine ---

function analyzeFileConditions(fileRecord) {
    const text = fileRecord.contentText;
    const size = fileRecord.size;
    const wordCount = fileRecord.wordCount;
    
    let score = 100;
    const checks = {
        size: { status: 'pass', details: `Tamanho do arquivo: ${(size / 1024 / 1024).toFixed(2)} MB.` },
        words: { status: 'pass', details: `Total de palavras: ${wordCount.toLocaleString('pt-BR')}.` },
        encoding: { status: 'pass', details: `Nenhum caractere de substituição detectado.` },
        ocr: { status: 'pass', details: `Qualidade do texto está excelente.` },
        format: { status: 'pass', details: `Estrutura de layout correta.` }
    };

    // 1. File Size check (limit 200MB)
    if (size > 200 * 1024 * 1024) {
        checks.size.status = 'fail';
        checks.size.details = `Tamanho excede limite do NotebookLM: ${(size / 1024 / 1024).toFixed(2)} MB (Max 200 MB).`;
        score -= 40;
    }

    // 2. Word Count check (limit 500k words)
    if (wordCount > 500000) {
        checks.words.status = 'warn';
        checks.words.details = `Palavras: ${wordCount.toLocaleString('pt-BR')} (Excede o limite de 500.000 do NotebookLM). Fracionamento necessário.`;
        score -= 10;
    } else if (wordCount === 0) {
        checks.words.status = 'fail';
        checks.words.details = `Documento vazio. Nenhuma palavra detectada.`;
        score -= 50;
    } else {
        checks.words.details = `Total de palavras: ${wordCount.toLocaleString('pt-BR')} (Dentro do limite de 500k).`;
    }

    // 3. Encoding & Corrupt Character Check (UTF-8 issues)
    const replacementCharCount = (text.match(/\uFFFD/g) || []).length;
    if (replacementCharCount > 0) {
        checks.encoding.status = replacementCharCount > 5 ? 'fail' : 'warn';
        checks.encoding.details = `Foram encontrados ${replacementCharCount} caracteres inválidos (\uFFFD). Pode haver problemas de encoding (UTF-8).`;
        score -= Math.min(30, replacementCharCount * 2);
    }

    // 4. OCR / Gibberish analysis
    if (text.length > 0) {
        // Look for gibberish indicators:
        // High density of special characters (excluding letters, numbers, standard punctuation, and spaces)
        const totalChars = text.length;
        const alphabetChars = (text.match(/[A-Za-zÀ-ÖØ-öø-ÿ]/g) || []).length;
        const numberChars = (text.match(/[0-9]/g) || []).length;
        const spaceChars = (text.match(/\s/g) || []).length;
        
        // Punctuation characters: , . ! ? ; : - _ ( ) " ' / \
        const commonPuncChars = (text.match(/[,.!?;\:\-\_\(\)\"\'\/\\«»““”]/g) || []).length;
        
        // Special weird symbols (often found in garbled OCR scans)
        const weirdChars = totalChars - (alphabetChars + numberChars + spaceChars + commonPuncChars);
        const weirdRatio = weirdChars / totalChars;

        // Check for words containing both letters and numbers mixed weirdly (e.g. th3, w0rld)
        const weirdWordsPattern = /\b\w*[a-zA-Z]+\d+[a-zA-Z]+\w*\b|\b\w*\d+[a-zA-Z]+\d+\w*\b/g;
        const weirdWords = (text.match(weirdWordsPattern) || []).length;
        
        if (weirdRatio > 0.05) {
            checks.ocr.status = 'fail';
            checks.ocr.details = `Alta taxa de ruído detectada (${(weirdRatio * 100).toFixed(1)}% de símbolos especiais). Comum em escaneamentos OCR ruins.`;
            score -= 30;
        } else if (weirdRatio > 0.02 || weirdWords > 15) {
            checks.ocr.status = 'warn';
            checks.ocr.details = `Possíveis artefatos de digitalização OCR (símbolos estranhos: ${(weirdRatio * 100).toFixed(1)}%, palavras mistas: ${weirdWords}).`;
            score -= 15;
        } else {
            checks.ocr.details = `Qualidade excelente (Apenas ${(weirdRatio * 100).toFixed(1)}% de caracteres especiais).`;
        }
    }

    // 5. Layout and Structure Analysis (Walls of text or bad breaklines)
    if (text.length > 0) {
        // Detect paragraphs
        const paragraphCount = text.split(/\n\s*\n/).length;
        
        // Check for line length anomalies (very long lines without breaks usually happen when text is badly formatted)
        const lines = text.split('\n');
        let maxLineLength = 0;
        let extremelyLongLines = 0;
        for (const line of lines) {
            if (line.length > maxLineLength) maxLineLength = line.length;
            if (line.length > 2000) extremelyLongLines++;
        }

        if (paragraphCount <= 1 && text.length > 3000) {
            checks.format.status = 'warn';
            checks.format.details = `O arquivo é uma grande "muralha de texto" (sem quebra de parágrafos). Isso prejudica a leitura do NotebookLM.`;
            score -= 15;
        } else if (extremelyLongLines > 2) {
            checks.format.status = 'warn';
            checks.format.details = `Detectadas linhas excessivamente longas (>2000 caracteres) sem quebras. Sugere-se formatar o layout.`;
            score -= 10;
        } else {
            checks.format.details = `Estrutura adequada: ${paragraphCount} parágrafos detectados. Média de ${(wordCount / Math.max(1, paragraphCount)).toFixed(0)} palavras por parágrafo.`;
        }
    }

    fileRecord.healthScore = Math.max(10, score);
    fileRecord.checks = checks;
}

// --- Queue Render ---

function renderQueue() {
    queueCountBadge.textContent = `${filesQueue.length} ${filesQueue.length === 1 ? 'arquivo' : 'arquivos'}`;
    
    if (filesQueue.length === 0) {
        queueList.innerHTML = `
            <div class="empty-state">
                <i data-lucide="files"></i>
                <p>Nenhum arquivo carregado ainda.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    queueList.innerHTML = "";
    filesQueue.forEach(file => {
        const itemDiv = document.createElement("div");
        itemDiv.className = `queue-item ${file.id === activeFileId ? 'active' : ''}`;
        itemDiv.setAttribute("onclick", `selectFile('${file.id}')`);
        
        let statusIcon = "";
        if (file.status === 'loading') {
            statusIcon = `<i data-lucide="loader" class="status-icon loading"></i>`;
        } else if (file.status === 'error') {
            statusIcon = `<i data-lucide="alert-triangle" class="status-icon danger"></i>`;
        } else {
            // Determine status based on health checklist
            const hasFail = Object.values(file.checks).some(c => c.status === 'fail');
            const hasWarn = Object.values(file.checks).some(c => c.status === 'warn');
            
            if (hasFail) statusIcon = `<i data-lucide="x-circle" class="status-icon danger"></i>`;
            else if (hasWarn) statusIcon = `<i data-lucide="alert-circle" class="status-icon warning"></i>`;
            else statusIcon = `<i data-lucide="check-circle-2" class="status-icon success"></i>`;
        }

        const sizeMB = (file.size / 1024 / 1024).toFixed(2);
        const countText = file.status === 'ready' ? `${file.wordCount.toLocaleString('pt-BR')} palavras` : 'Lendo...';

        itemDiv.innerHTML = `
            <div class="queue-item-icon ${file.ext}">${file.ext}</div>
            <div class="queue-item-details">
                <h4>${file.name}</h4>
                <div class="meta">
                    <span>${sizeMB} MB</span>
                    <span>•</span>
                    <span>${countText}</span>
                </div>
            </div>
            <div class="queue-item-status">
                ${statusIcon}
            </div>
        `;
        queueList.appendChild(itemDiv);
    });
    lucide.createIcons();
}

// --- Active File Detail Control ---

function selectFile(fileId) {
    activeFileId = fileId;
    
    // Highlight active element in list
    const items = queueList.querySelectorAll('.queue-item');
    items.forEach((item, index) => {
        const file = filesQueue[index];
        if (file && file.id === fileId) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    const file = filesQueue.find(f => f.id === fileId);
    if (!file) return;

    if (file.status === 'loading') {
        noSelectionCard.classList.remove("hidden");
        analysisDashboard.classList.add("hidden");
        noSelectionCard.innerHTML = `
            <div class="welcome-content">
                <i data-lucide="loader" class="status-icon loading" style="width: 48px; height: 48px; color: var(--primary); animation: spin 1s linear infinite;"></i>
                <h2>Processando arquivo...</h2>
                <p>Por favor, aguarde enquanto extraímos e analisamos o texto do seu documento.</p>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    if (file.status === 'error') {
        noSelectionCard.classList.remove("hidden");
        analysisDashboard.classList.add("hidden");
        noSelectionCard.innerHTML = `
            <div class="welcome-content">
                <i data-lucide="alert-triangle" style="width: 48px; height: 48px; color: var(--danger);"></i>
                <h2>Erro ao ler arquivo</h2>
                <p>${file.errorMsg}</p>
                <button class="btn btn-secondary btn-sm" onclick="removeFile('${file.id}')">Remover da fila</button>
            </div>
        `;
        lucide.createIcons();
        return;
    }

    // Reset view
    noSelectionCard.classList.add("hidden");
    analysisDashboard.classList.remove("hidden");

    // File name and ext
    dbFileExt.textContent = file.ext;
    dbFileExt.className = `file-type-badge ${file.ext}`;
    dbFileName.textContent = file.name;

    // Health score gauge animation
    animateHealthGauge(file.healthScore);

    // Word Progress Update
    currentWordCount.textContent = file.wordCount.toLocaleString('pt-BR');
    
    const wordLimitTarget = parseInt(wordLimitSlider.value);
    const wordPercentage = Math.min(100, (file.wordCount / 500000) * 100);
    
    wordProgressBar.style.width = `${wordPercentage}%`;
    wordPercentageText.textContent = `${Math.round(wordPercentage)}%`;
    
    if (file.wordCount > 500000) {
        wordProgressBar.style.background = 'var(--danger)';
        wordStatusText.textContent = 'Excede limite!';
        wordStatusText.style.color = 'var(--danger)';
        wordDescription.textContent = `Seu arquivo excede o limite absoluto do NotebookLM. É altamente recomendável fracioná-lo em partes menores.`;
    } else if (file.wordCount > wordLimitTarget) {
        wordProgressBar.style.background = 'var(--warning)';
        wordStatusText.textContent = 'Acima do limite customizado';
        wordStatusText.style.color = 'var(--warning)';
        wordDescription.textContent = `O arquivo está dentro do limite do NotebookLM (500k), mas ultrapassa o limite de segurança configurado de ${wordLimitTarget.toLocaleString('pt-BR')} palavras.`;
    } else {
        wordProgressBar.style.background = 'var(--primary-gradient)';
        wordStatusText.textContent = 'Tamanho ideal';
        wordStatusText.style.color = 'var(--success)';
        wordDescription.textContent = `Este documento tem o tamanho ideal e não precisa de fracionamento para ser lido no NotebookLM.`;
    }

    // Set Checklist items status
    updateChecklistUI(file.checks);

    // Set preview text
    updatePreviewUI(file.contentText);

    // Initial Split Recommendation
    currentSplitParts = [];
    splitResultsList.classList.add("hidden");
    btnDownloadZip.classList.add("hidden");
    updateSplitRecommendation();
}

function removeFile(fileId) {
    filesQueue = filesQueue.filter(f => f.id !== fileId);
    if (activeFileId === fileId) {
        activeFileId = null;
        noSelectionCard.classList.remove("hidden");
        analysisDashboard.classList.add("hidden");
        // Reset welcome card HTML
        noSelectionCard.innerHTML = `
            <div class="welcome-content">
                <div class="welcome-animation">
                    <i data-lucide="sparkles"></i>
                </div>
                <h2>Análise de Arquivos para NotebookLM</h2>
                <p>Faça o upload ou selecione um arquivo da fila para ver a saúde do documento, contagem de palavras detalhada e opções de divisão inteligente.</p>
                <div class="features-list">
                    <div class="feature-item">
                        <i data-lucide="check-circle-2"></i>
                        <span><strong>Qualidade OCR:</strong> Detecta falhas de digitalização e caracteres corrompidos.</span>
                    </div>
                    <div class="feature-item">
                        <i data-lucide="split"></i>
                        <span><strong>Fracionamento:</strong> Divide o texto mantendo a estrutura sem cortar frases ao meio.</span>
                    </div>
                    <div class="feature-item">
                        <i data-lucide="shield-check"></i>
                        <span><strong>Privacidade Total:</strong> Processamento feito 100% no seu navegador.</span>
                    </div>
                </div>
            </div>
        `;
        
        // Hide preview content
        previewText.textContent = "Selecione um arquivo acima para ver o texto extraído aqui...";
        lineNumbers.innerHTML = "";
        previewStatsText.textContent = "Apenas visualização do texto extraído";
        closePreviewDrawer();
    }
    renderQueue();
}

// Health Circle Animator
function animateHealthGauge(targetScore) {
    let currentScore = 0;
    const interval = setInterval(() => {
        if (currentScore >= targetScore) {
            clearInterval(interval);
            currentScore = targetScore;
        }
        
        healthPercentage.textContent = `${currentScore}%`;
        
        // Conic gradient mapping
        let color = 'var(--success)';
        if (targetScore < 50) color = 'var(--danger)';
        else if (targetScore < 80) color = 'var(--warning)';
        
        healthCircle.style.background = `conic-gradient(${color} ${currentScore}%, rgba(255,255,255,0.05) ${currentScore}%)`;
        
        currentScore += 2;
    }, 10);

    // Description text
    if (targetScore >= 85) {
        healthDescription.textContent = "Documento em excelentes condições de processamento.";
    } else if (targetScore >= 60) {
        healthDescription.textContent = "Documento em condições aceitáveis, com pequenos alertas identificados.";
    } else {
        healthDescription.textContent = "Problemas críticos de codificação, ruído de OCR ou formatação detectados.";
    }
}

// Checklist updates
function updateChecklistUI(checks) {
    const listConfig = [
        { id: 'size', item: chkSize },
        { id: 'words', item: chkWords },
        { id: 'encoding', item: chkEncoding },
        { id: 'ocr', item: chkOcr },
        { id: 'format', item: chkFormat }
    ];

    listConfig.forEach(cfg => {
        const checkResult = checks[cfg.id];
        cfg.item.className = `checklist-item ${checkResult.status}`;
        
        let iconName = "check-circle-2";
        if (checkResult.status === 'warn') iconName = "alert-circle";
        else if (checkResult.status === 'fail') iconName = "x-circle";
        
        const iconContainer = cfg.item.querySelector('.chk-status-icon');
        iconContainer.innerHTML = `<i data-lucide="${iconName}"></i>`;
        
        const detailsContainer = cfg.item.querySelector('.chk-details');
        detailsContainer.textContent = checkResult.details;
    });
    
    lucide.createIcons();
}

// Split details and instructions recommendation
function updateSplitRecommendation() {
    const file = filesQueue.find(f => f.id === activeFileId);
    if (!file) return;

    const wordLimitTarget = parseInt(wordLimitSlider.value);
    
    if (file.wordCount <= wordLimitTarget) {
        splitSummaryText.innerHTML = `Este documento está dentro do limite configurado de <strong>${wordLimitTarget.toLocaleString('pt-BR')}</strong> palavras e <strong>não necessita</strong> de divisão. Se desejar, você pode forçar a divisão diminuindo o limite de palavras no painel esquerdo.`;
        btnExecuteSplit.innerHTML = `<i data-lucide="scissors"></i> Forçar Divisão`;
    } else {
        const estimateParts = Math.ceil(file.wordCount / wordLimitTarget);
        splitSummaryText.innerHTML = `O documento ultrapassa o limite configurado. Recomendamos dividi-lo em aproximadamente <strong>${estimateParts} partes</strong> de até ${wordLimitTarget.toLocaleString('pt-BR')} palavras cada.`;
        btnExecuteSplit.innerHTML = `<i data-lucide="split"></i> Dividir Documento`;
    }
    
    lucide.createIcons();
}

// --- Preview & Text Highlighting logic ---

function updatePreviewUI(text) {
    if (!text) {
        previewText.textContent = "Documento sem texto extraído.";
        lineNumbers.innerHTML = "";
        previewStatsText.textContent = "";
        return;
    }

    previewStatsText.textContent = `${getWordCount(text).toLocaleString('pt-BR')} palavras | ${text.length.toLocaleString('pt-BR')} caracteres`;
    
    // To prevent browser lag with massive documents, truncate preview text to first 50k characters
    let previewContent = text;
    let isTruncated = false;
    if (text.length > 80000) {
        previewContent = text.substring(0, 80000);
        isTruncated = true;
    }

    // Highlighting replacements & OCR artifacts inside the preview
    // Safe string escape first to prevent HTML injection
    let escapedText = escapeHTML(previewContent);
    
    // Highlight replacement characters
    escapedText = escapedText.replace(/\uFFFD/g, '<span class="highlight-repl" title="Caractere Corrompido">\uFFFD</span>');
    
    // Highlight OCR artifacts like sequences of weird symbols (e.g. |||, _/\, ~~)
    // Regex matches sequences of weird symbols
    escapedText = escapedText.replace(/([\\\/\|\_\*\[\]\^\~]{2,})/g, '<span class="highlight-ocr" title="Provável Ruído de OCR">$1</span>');

    if (isTruncated) {
        escapedText += `\n\n\n--- [O TEXTO DO DOCUMENTO FOI RESUMIDO NO VISUALIZADOR PARA EVITAR LENTIDÃO - O ARQUIVO COMPLETO SERÁ DIVIDIDO TOTALMENTE] ---`;
    }

    previewText.innerHTML = escapedText;
    
    // Setup line numbers
    const linesCount = previewContent.split('\n').length + (isTruncated ? 3 : 0);
    let lineNumsHTML = "";
    for (let i = 1; i <= linesCount; i++) {
        lineNumsHTML += `<div>${i}</div>`;
    }
    lineNumbers.innerHTML = lineNumsHTML;
}

// Escape helper
function escapeHTML(str) {
    return str
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// --- Splitting Engine (Smart Logic) ---

// Chapter Detection Algorithm
function detectChapters(text) {
    const lines = text.split('\n');
    const chapters = [];
    
    // Patterns to detect chapter titles:
    // 1. Markdown titles: #, ##, ###
    // 2. Lines starting with keywords like "Capítulo", "Chapter", "Seção", "Section", "Parte", "Part" followed by digits or roman numerals
    // 3. Isolated uppercase lines of length 3-80 containing alphabetical characters, surrounded by empty lines
    const chapterKeywordRegex = /^\s*(?:cap[íi]tulo|chapter|se[çc][ãa]o|section|parte|part)\b/i;
    const romanNumeralsRegex = /^\s*[IVXLCDM]+\b/i;
    
    let currentChapterTitle = "Início / Introdução";
    let currentChapterLines = [];
    let chapterCount = 0;
    
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        
        if (trimmed === "") {
            currentChapterLines.push(line);
            continue;
        }
        
        let isHeading = false;
        let headingTitle = trimmed;
        
        // 1. Markdown Heading
        if (trimmed.startsWith('# ') || trimmed.startsWith('## ') || trimmed.startsWith('### ')) {
            isHeading = true;
            headingTitle = trimmed.replace(/^#+\s+/, '');
        } 
        // 2. Keyword Heading (e.g. Capítulo 1, Chapter II)
        else if (chapterKeywordRegex.test(trimmed) || (romanNumeralsRegex.test(trimmed) && trimmed.length < 50)) {
            // Confirm it stands alone or has reasonable length
            if (trimmed.length < 60) {
                isHeading = true;
                headingTitle = trimmed;
            }
        }
        // 3. Standalone UPPERCASE title
        else if (trimmed.length >= 3 && trimmed.length <= 80 && trimmed === trimmed.toUpperCase() && /[A-ZÀ-ÖØ-ß]/.test(trimmed)) {
            const prevEmpty = i === 0 || lines[i-1].trim() === "";
            const nextEmpty = i === lines.length - 1 || lines[i+1].trim() === "";
            if (prevEmpty && nextEmpty) {
                isHeading = true;
                headingTitle = trimmed;
            }
        }
        
        if (isHeading) {
            // Push previous chapter
            if (currentChapterLines.length > 0) {
                const chapText = currentChapterLines.join('\n');
                if (chapText.trim() || chapterCount > 0) {
                    chapters.push({
                        title: currentChapterTitle,
                        text: chapText,
                        wordCount: getWordCount(chapText)
                    });
                    chapterCount++;
                }
            }
            
            currentChapterTitle = headingTitle;
            currentChapterLines = [line];
        } else {
            currentChapterLines.push(line);
        }
    }
    
    // Push the final chapter
    if (currentChapterLines.length > 0) {
        const chapText = currentChapterLines.join('\n');
        if (chapText.trim() || chapterCount > 0) {
            chapters.push({
                title: currentChapterTitle,
                text: chapText,
                wordCount: getWordCount(chapText)
            });
        }
    }
    
    return chapters;
}

// Splits keeping chapters intact
function splitByChapter(text, maxWords) {
    const chapters = detectChapters(text);
    
    // If only 1 chapter is detected, or the chapters don't make sense, fall back to paragraph strategy
    if (chapters.length <= 1) {
        return splitByBoundary(text, maxWords, /\n\s*\n/);
    }
    
    const parts = [];
    let currentPartText = "";
    let currentPartWordCount = 0;
    
    for (const chapter of chapters) {
        const chapterWords = chapter.wordCount;
        
        // If a single chapter is larger than the limit, split it internally
        if (chapterWords > maxWords) {
            if (currentPartText.trim()) {
                parts.push(currentPartText);
                currentPartText = "";
                currentPartWordCount = 0;
            }
            
            // Split the large chapter by paragraphs
            const subParagraphs = splitByBoundary(chapter.text, maxWords, /\n\s*\n/);
            for (let j = 0; j < subParagraphs.length - 1; j++) {
                parts.push(subParagraphs[j]);
            }
            currentPartText = subParagraphs[subParagraphs.length - 1] || "";
            currentPartWordCount = getWordCount(currentPartText);
            continue;
        }
        
        if (currentPartWordCount + chapterWords > maxWords && currentPartWordCount > 0) {
            parts.push(currentPartText);
            currentPartText = chapter.text;
            currentPartWordCount = chapterWords;
        } else {
            if (currentPartText.length > 0) {
                currentPartText += "\n\n";
            }
            currentPartText += chapter.text;
            currentPartWordCount += chapterWords;
        }
    }
    
    if (currentPartText.trim()) {
        parts.push(currentPartText);
    }
    
    return parts;
}

function executeSplitting() {
    const file = filesQueue.find(f => f.id === activeFileId);
    if (!file) return;

    const wordLimit = parseInt(wordLimitSlider.value);
    const strategy = splitStrategy.value;
    const includeHeader = addHeaderInfo.checked;
    const format = outputFormat.value;

    const text = file.contentText;
    const wordsArray = text.split(/(\s+)/); // Keep whitespace tokens for reconstruction
    
    let parts = [];
    
    if (strategy === 'word') {
        parts = splitByExactWord(wordsArray, wordLimit);
    } else if (strategy === 'sentence') {
        parts = splitByBoundary(text, wordLimit, /[.!?]+(\s+|$)/);
    } else if (strategy === 'chapter') {
        parts = splitByChapter(text, wordLimit);
    } else { // 'paragraph'
        parts = splitByBoundary(text, wordLimit, /\n\s*\n/);
    }

    // Post-process parts to add names, headers, and word counts
    currentSplitParts = parts.map((partText, index) => {
        const partNumber = index + 1;
        const totalParts = parts.length;
        const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
        const partFileName = `${baseName} - Parte ${partNumber}.${format}`;
        
        let finalContent = partText.trim();
        if (includeHeader) {
            const header = `[Parte ${partNumber} de ${totalParts} | Documento: ${file.name}]\n` +
                           `[Data de Otimização: ${new Date().toLocaleDateString('pt-BR')}]\n` +
                           `============================================================\n\n`;
            finalContent = header + finalContent;
        }

        return {
            partNumber: partNumber,
            totalParts: totalParts,
            name: partFileName,
            text: finalContent,
            wordCount: getWordCount(finalContent)
        };
    });

    renderSplitResults();
    updatePreviewWithSplits(parts);
}

// Exactly split by word boundary
function splitByExactWord(wordsArray, maxWords) {
    let parts = [];
    let currentPartTokens = [];
    let wordCounter = 0;

    for (let i = 0; i < wordsArray.length; i++) {
        const token = wordsArray[i];
        const isWord = /\S+/.test(token);

        currentPartTokens.push(token);
        if (isWord) {
            wordCounter++;
        }

        if (wordCounter >= maxWords) {
            parts.push(currentPartTokens.join(''));
            currentPartTokens = [];
            wordCounter = 0;
        }
    }

    if (currentPartTokens.length > 0) {
        const textSegment = currentPartTokens.join('');
        if (textSegment.trim()) {
            parts.push(textSegment);
        }
    }

    return parts;
}

// Split by paragraph or sentence boundary
function splitByBoundary(text, maxWords, separatorRegex) {
    const sections = text.split(separatorRegex);
    const separators = text.match(separatorRegex) || [];
    
    let parts = [];
    let currentPartText = "";
    let currentWordCount = 0;

    for (let i = 0; i < sections.length; i++) {
        const section = sections[i];
        const sectionWords = getWordCount(section);
        const separator = separators[i] || "";

        if (sectionWords > maxWords) {
            if (currentPartText.trim()) {
                parts.push(currentPartText);
                currentPartText = "";
                currentWordCount = 0;
            }
            const sectionTokens = section.split(/(\s+)/);
            const subParts = splitByExactWord(sectionTokens, maxWords);
            
            for (let j = 0; j < subParts.length - 1; j++) {
                parts.push(subParts[j]);
            }
            
            currentPartText = subParts[subParts.length - 1] || "";
            currentWordCount = getWordCount(currentPartText);
            currentPartText += separator;
            continue;
        }

        if (currentWordCount + sectionWords > maxWords && currentWordCount > 0) {
            parts.push(currentPartText);
            currentPartText = section + separator;
            currentWordCount = sectionWords;
        } else {
            currentPartText += section + separator;
            currentWordCount += sectionWords;
        }
    }

    if (currentPartText.trim()) {
        parts.push(currentPartText);
    }

    return parts;
}

// Render split parts links in DOM
function renderSplitResults() {
    splitResultsList.innerHTML = "";
    splitResultsList.classList.remove("hidden");
    btnDownloadZip.classList.remove("hidden");

    currentSplitParts.forEach(part => {
        const resultItem = document.createElement("div");
        resultItem.className = "split-result-item";
        
        resultItem.innerHTML = `
            <div class="split-result-info">
                <span class="part-label">Parte ${part.partNumber}/${part.totalParts}</span>
                <h5>${part.name}</h5>
                <span class="split-result-meta">${part.wordCount.toLocaleString('pt-BR')} palavras</span>
            </div>
            <button class="btn btn-secondary btn-sm" onclick="downloadPart(${part.partNumber})">
                <i data-lucide="download"></i>
                Baixar
            </button>
        `;
        splitResultsList.appendChild(resultItem);
    });

    lucide.createIcons();
    splitResultsList.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// Triggers text preview updates showing split lines
function updatePreviewWithSplits(parts) {
    if (parts.length <= 1) return;
    
    let previewWithDividers = "";
    const renderLimit = Math.min(3, parts.length);
    
    let finalHtml = "";
    for (let i = 0; i < renderLimit; i++) {
        let escapedSection = escapeHTML(parts[i]);
        escapedSection = escapedSection.replace(/\uFFFD/g, '<span class="highlight-repl" title="Caractere Corrompido">\uFFFD</span>');
        escapedSection = escapedSection.replace(/([\\\/\|\_\*\[\]\^\~]{2,})/g, '<span class="highlight-ocr" title="Provável Ruído de OCR">$1</span>');
        
        finalHtml += escapedSection;
        
        if (i < parts.length - 1) {
            finalHtml += `\n<div class="split-divider-line"><span class="split-divider-tag">QUEBRA DE PARTE ${i+1} ➔ PARTE ${i+2}</span></div>\n`;
        }
    }
    
    if (parts.length > 3) {
        finalHtml += `\n\n\n<div style="color:var(--color-text-dim); text-align:center; padding:1.5rem 0;">--- OUTRAS ${parts.length - 3} PARTES NÃO RENDERIZADAS NO PREVIEW ---</div>`;
    }

    previewText.innerHTML = finalHtml;
    
    // Recount lines
    const linesCount = previewText.innerText.split('\n').length;
    let lineNumsHTML = "";
    for (let i = 1; i <= linesCount; i++) {
        lineNumsHTML += `<div>${i}</div>`;
    }
    lineNumbers.innerHTML = lineNumsHTML;

    // Auto-open preview drawer to show split visualization if closed
    const appContainer = document.querySelector(".app-container");
    if (!appContainer.classList.contains("preview-open")) {
        togglePreviewDrawer();
    }
}

// Asynchronous layout & PDF rendering to keep UI responsive
function generatePDFAsync(text, filename, progressCallback) {
    return new Promise((resolve, reject) => {
        try {
            const { jsPDF } = window.jspdf;
            const doc = new jsPDF({
                orientation: 'p',
                unit: 'mm',
                format: 'a4'
            });
            
            doc.setFont("Helvetica");
            doc.setFontSize(10.5);
            
            const pageHeight = 297;
            const pageWidth = 210;
            const margin = 20;
            const contentWidth = pageWidth - 2 * margin; // 170 mm
            const lineHeight = 5.5; // mm
            
            const rawLines = text.split('\n');
            let docLines = [];
            
            let lineIndex = 0;
            const lineBatchSize = 1500;
            
            // Step 1: Format text lines to size asynchronously
            function processLineBatch() {
                const end = Math.min(lineIndex + lineBatchSize, rawLines.length);
                for (let i = lineIndex; i < end; i++) {
                    const rawLine = rawLines[i];
                    if (rawLine.trim() === "") {
                        docLines.push("");
                    } else {
                        const split = doc.splitTextToSize(rawLine, contentWidth);
                        docLines.push(...split);
                    }
                }
                
                lineIndex = end;
                
                if (lineIndex < rawLines.length) {
                    const percent = Math.round((lineIndex / rawLines.length) * 40); // 0-40% progress
                    progressCallback(percent, `Formatando linhas: ${lineIndex.toLocaleString('pt-BR')} / ${rawLines.length.toLocaleString('pt-BR')}`);
                    setTimeout(processLineBatch, 0);
                } else {
                    writePDFPages();
                }
            }
            
            let cursorY = 22; // Content starts below header line
            let pageNum = 1;
            let docLineIndex = 0;
            const writeBatchSize = 1000;
            
            // Draw decorations on page 1
            drawPageDecorations(doc, pageNum, filename);

            // Step 2: Write lines to doc pages asynchronously
            function writePDFPages() {
                const end = Math.min(docLineIndex + writeBatchSize, docLines.length);
                for (let i = docLineIndex; i < end; i++) {
                    const line = docLines[i];
                    
                    // Content limit
                    if (cursorY + lineHeight > 276) {
                        doc.addPage();
                        pageNum++;
                        cursorY = 22;
                        drawPageDecorations(doc, pageNum, filename);
                    }
                    
                    doc.text(line, margin, cursorY);
                    cursorY += lineHeight;
                }
                
                docLineIndex = end;
                
                if (docLineIndex < docLines.length) {
                    const percent = 40 + Math.round((docLineIndex / docLines.length) * 55); // 40-95% progress
                    progressCallback(percent, `Gerando páginas PDF: Página ${pageNum} (Linha ${docLineIndex.toLocaleString('pt-BR')} / ${docLines.length.toLocaleString('pt-BR')})`);
                    setTimeout(writePDFPages, 0);
                } else {
                    progressCallback(98, "Compilando PDF e salvando...");
                    setTimeout(() => {
                        try {
                            const blob = doc.output('blob');
                            resolve(blob);
                        } catch (err) {
                            reject(err);
                        }
                    }, 50);
                }
            }
            
            function drawPageDecorations(d, num, docName) {
                d.saveGraphicsState();
                d.setFont("Helvetica", "oblique");
                d.setFontSize(8);
                d.setTextColor(130, 130, 130);
                
                // Header (first 50 chars of filename)
                const dispName = docName.length > 50 ? docName.substring(0, 47) + "..." : docName;
                d.text(dispName, 20, 12);
                d.setDrawColor(225, 225, 225);
                d.setLineWidth(0.15);
                d.line(20, 14, 190, 14); // Line below header
                
                // Footer
                d.line(20, 281, 190, 281); // Line above footer
                d.text(`Página ${num}`, 190, 286, { align: 'right' });
                d.restoreGraphicsState();
            }
            
            progressCallback(2, "Iniciando estruturação de texto...");
            processLineBatch();
            
        } catch (err) {
            reject(err);
        }
    });
}

// Download individual part
window.downloadPart = async function(partNumber) {
    const part = currentSplitParts.find(p => p.partNumber === partNumber);
    if (!part) return;

    const format = outputFormat.value;
    
    if (format === 'pdf') {
        progressOverlay.classList.remove("hidden");
        progressTitle.textContent = "Gerando PDF...";
        progressSubtitle.textContent = `Compilando a Parte ${partNumber} do documento. Por favor, aguarde.`;
        
        try {
            const blob = await generatePDFAsync(part.text, part.name, (percent, statusText) => {
                progressBarFill.style.width = `${percent}%`;
                progressPercentage.textContent = `${percent}%`;
                progressStatusText.textContent = statusText;
            });
            
            const link = document.createElement("a");
            link.href = URL.createObjectURL(blob);
            link.download = part.name;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (error) {
            console.error("Erro ao gerar PDF:", error);
            alert("Ocorreu um erro ao gerar o PDF. Tente salvar em formato TXT.");
        } finally {
            progressOverlay.classList.add("hidden");
        }
    } else {
        const blob = new Blob([part.text], { type: "text/plain;charset=utf-8" });
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = part.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};

// Download ZIP bundle of all parts
async function downloadAllAsZip() {
    if (currentSplitParts.length === 0) return;
    
    const format = outputFormat.value;
    const zip = new JSZip();
    const file = filesQueue.find(f => f.id === activeFileId);
    const baseName = file ? (file.name.substring(0, file.name.lastIndexOf('.')) || file.name) : "documento_otimizado";
    const zipName = `${baseName}_partes.zip`;

    if (format === 'pdf') {
        progressOverlay.classList.remove("hidden");
        progressTitle.textContent = "Gerando Lote de PDFs...";
        
        try {
            for (let i = 0; i < currentSplitParts.length; i++) {
                const part = currentSplitParts[i];
                progressSubtitle.textContent = `Gerando arquivo PDF da Parte ${part.partNumber} de ${currentSplitParts.length}...`;
                
                const pdfBlob = await generatePDFAsync(part.text, part.name, (percent, statusText) => {
                    const stepPercent = Math.round(((i + (percent / 100)) / currentSplitParts.length) * 90);
                    progressBarFill.style.width = `${stepPercent}%`;
                    progressPercentage.textContent = `${stepPercent}%`;
                    progressStatusText.textContent = `Parte ${part.partNumber}: ${statusText}`;
                });
                
                zip.file(part.name, pdfBlob);
            }
            
            progressSubtitle.textContent = "Criando arquivo ZIP...";
            progressStatusText.textContent = "Compactando os PDFs gerados...";
            progressBarFill.style.width = "95%";
            progressPercentage.textContent = "95%";
            
            await new Promise(resolve => setTimeout(resolve, 300));
            
            const zipContent = await zip.generateAsync({ type: "blob" });
            
            const link = document.createElement("a");
            link.href = URL.createObjectURL(zipContent);
            link.download = zipName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
        } catch (error) {
            console.error("Erro ao gerar ZIP de PDFs:", error);
            alert("Ocorreu um erro ao gerar os PDFs no ZIP. Tente exportar individualmente ou use o formato TXT.");
        } finally {
            progressOverlay.classList.add("hidden");
        }
    } else {
        currentSplitParts.forEach(part => {
            zip.file(part.name, part.text);
        });

        const originalContent = btnDownloadZip.innerHTML;
        btnDownloadZip.innerHTML = `<i data-lucide="loader" class="loading" style="animation: spin 1s linear infinite;"></i> Compactando...`;
        lucide.createIcons();

        try {
            const content = await zip.generateAsync({ type: "blob" });
            const link = document.createElement("a");
            link.href = URL.createObjectURL(content);
            link.download = zipName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            console.error("Erro ao gerar arquivo ZIP:", err);
            alert("Ocorreu um erro ao comprimir os arquivos.");
        } finally {
            btnDownloadZip.innerHTML = originalContent;
            lucide.createIcons();
        }
    }
}

// --- Preview Drawer Controller ---

function togglePreviewDrawer() {
    const appContainer = document.querySelector(".app-container");
    const isOpen = appContainer.classList.toggle("preview-open");
    
    previewContent.classList.toggle("collapsed", !isOpen);
    previewToggleIcon.setAttribute("data-lucide", isOpen ? "chevron-down" : "chevron-up");
    
    lucide.createIcons();
}

function closePreviewDrawer() {
    const appContainer = document.querySelector(".app-container");
    appContainer.classList.remove("preview-open");
    previewContent.classList.add("collapsed");
    previewToggleIcon.setAttribute("data-lucide", "chevron-up");
    lucide.createIcons();
}
