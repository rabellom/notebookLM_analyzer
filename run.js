const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 8000;
const DIRECTORY = __dirname;

const MIME_TYPES = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.gif': 'image/gif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

const server = http.createServer((req, res) => {
    // Evita cache durante desenvolvimento
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    // Remove parâmetros de busca da URL para carregar arquivos estáticos corretamente
    const cleanUrl = req.url.split('?')[0];
    let filePath = path.join(DIRECTORY, cleanUrl === '/' ? 'index.html' : cleanUrl);
    
    filePath = path.resolve(filePath);
    if (!filePath.startsWith(DIRECTORY)) {
        res.statusCode = 403;
        res.end('Acesso Negado');
        return;
    }

    const ext = path.extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';

    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.statusCode = 404;
                res.end('Arquivo Não Encontrado');
            } else {
                res.statusCode = 500;
                res.end(`Erro no Servidor: ${err.code}`);
            }
        } else {
            res.writeHead(200, { 'Content-Type': contentType });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, () => {
    console.log("======================================================================");
    console.log(`  NotebookLM Document Optimizer & Analyzer rodando localmente!`);
    console.log(`  Acesse em seu navegador: http://localhost:${PORT}`);
    console.log(`  Pasta de Trabalho: ${DIRECTORY}`);
    console.log("  Para encerrar o servidor, pressione CTRL+C neste console.");
    console.log("======================================================================");

    const url = `http://localhost:${PORT}`;
    const startCmd = process.platform === 'win32' ? 'start' : process.platform === 'darwin' ? 'open' : 'xdg-open';
    
    // Pequeno delay para garantir que o servidor esteja ouvindo
    setTimeout(() => {
        exec(`${startCmd} ${url}`);
    }, 500);
});
