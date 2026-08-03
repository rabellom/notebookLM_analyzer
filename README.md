# NotebookLM Document Optimizer & Analyzer 🚀

Uma ferramenta web local e privada para otimizar, analisar e fracionar documentos para o **NotebookLM**.

O NotebookLM possui limites estritos por documento individual (máximo de 500.000 palavras e 200 MB). Este otimizador analisa a qualidade dos arquivos, encontra problemas de codificação e erros de OCR comuns, e fraciona automaticamente arquivos gigantescos em partes menores que conservam parágrafos ou frases inteiras (sem cortar ideias pela metade).

---

## ✨ Funcionalidades

1. **Privacidade Absoluta (100% Client-Side)**: Nossos parsers processam o texto do seu PDF, DOCX, TXT ou MD diretamente no seu navegador. Nenhum dado é enviado para servidores externos.
2. **Análise de Saúde do Documento**:
   - **Tamanho do Arquivo**: Valida o limite de 200 MB por documento.
   - **Contagem Estrita de Palavras**: Confere o limite de 500.000 palavras.
   - **Validação de Encoding (UTF-8)**: Detecta caracteres de substituição corrompidos (`\uFFFD`) comuns em importações com erros de codificação.
   - **Qualidade de OCR (Ruído)**: Detecta sequências anômalas de símbolos especiais e falhas de digitalização em PDFs convertidos.
   - **Estrutura e Parágrafos**: Verifica se o arquivo é uma "muralha de texto" sem quebra de parágrafos ou se há linhas excessivamente longas.
3. **Divisão Inteligente e Preservação de Capítulos (Chapter-Preserving)**:
   - **Por Capítulo (Recomendado)**: Escaneia o texto em busca de cabeçalhos de capítulos (como `# Título`, `Capítulo X`, `Seção X`, ou títulos isolados em caixa alta) e divide o arquivo agrupando os capítulos de forma íntegra. Evita que divisões ocorram no meio de uma seção do capítulo!
   - **Por Parágrafo**: Fatia o texto nas quebras de parágrafo (`\n\n`) mais próximas antes de atingir o limite.
   - **Por Sentença**: Fatia o texto nas pontuações finais de frase (`.`, `!`, `?`) mais próximas.
   - **Por Palavra Exata**: Fatia no limite exato determinado (caso as outras estratégias não se apliquem).
4. **Geração de PDF nativo**:
   - Permite escolher o formato de saída: **PDF (.pdf)** ou **Texto Plano (.txt)**.
   - Os PDFs gerados são automaticamente paginados em tamanho A4 com fontes limpas, margens e numeração de página e cabeçalho dinâmico.
   - Processamento de layout assíncrono com modal de progresso em tempo real ("Gerando página X de Y") para não congelar o navegador do usuário.
5. **Exportação Facilitada**:
   - Cabeçalhos de contexto automático adicionados em cada parte: `[Parte X de Y | Documento: nome.pdf]` para guiar a IA do NotebookLM.
   - Download de frações individuais.
   - Download completo de todas as frações agrupadas em um único arquivo `.ZIP`.
6. **Painel de Visualização & Preview**:
   - Veja o texto extraído e a marcação de onde ocorrerão as quebras do documento antes de baixar.
   - Destaque em tempo real para caracteres corrompidos e ruído OCR no texto.

---

## 🛠️ Como Executar

A aplicação foi projetada para rodar localmente de forma simples utilizando **Node.js** (que já está instalado em seu sistema) ou **Python** (como fallback).

### Opção 1: Execução Simplificada (Windows)
1. Dê um duplo-clique no arquivo `run.bat`.
2. O servidor iniciará e seu navegador padrão se abrirá automaticamente na página da aplicação: `http://localhost:8000`.

### Opção 2: Via Terminal (Node.js)
1. Abra o terminal na pasta do projeto e execute:
   ```bash
   node run.js
   ```

### Opção 3: Via Terminal (Python)
Se preferir usar o Python, execute no terminal:
   ```bash
   python run.py
   ```

---

## 📂 Formatos de Arquivo Suportados
- **TXT / MD**: Arquivos de texto simples e markdown de qualquer tamanho.
- **PDF**: Extração e contagem dinâmica página por página de PDFs pesquisáveis. (PDFs baseados puramente em imagem ou escaneados sem OCR serão detectados como vazios).
- **DOCX**: Conversão local rápida de arquivos do Microsoft Word.

---

## ⚙️ Tecnologias Utilizadas
- **HTML5 e CSS3 (Vanilla)**: Design premium no estilo Glassmorphism, totalmente responsivo, animado e customizado para modo escuro.
- **JavaScript (ES6+)**: Processamento das lógicas de fracionamento de arquivos.
- **Bibliotecas Externas (CDNs)**:
  - [PDF.js](https://mozilla.github.io/pdf.js/): Motor de leitura e extração de PDF no navegador.
  - [Mammoth.js](https://github.com/mwm/mammoth.js): Conversor de DOCX para texto simples.
  - [JSZip](https://stuk.github.io/jszip/): Geração rápida de arquivos `.ZIP` agrupados.
  - [jsPDF](https://github.com/parallax/jsPDF): Biblioteca de geração dinâmica de PDFs.
  - [Lucide Icons](https://lucide.dev/): Biblioteca de ícones modernos e minimalistas.
  - Google Fonts (Outfit / JetBrains Mono).
