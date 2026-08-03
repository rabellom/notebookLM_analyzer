import http.server
import socketserver
import webbrowser
import threading
import sys
import os

PORT = 8000
DIRECTORY = os.path.dirname(os.path.abspath(__file__))

class SafeHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Prevent caching for development ease
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        super().end_headers()

def open_browser():
    try:
        webbrowser.open(f'http://localhost:{PORT}/')
    except Exception as e:
        print(f"Não foi possível abrir o navegador automaticamente: {e}")

if __name__ == '__main__':
    # Certifica que estamos servindo a pasta correta
    if DIRECTORY:
        os.chdir(DIRECTORY)
    
    server_started = False
    
    for attempt in range(10):
        try:
            handler = SafeHandler
            with socketserver.TCPServer(("", PORT), handler) as httpd:
                print("=" * 70)
                print(f" NotebookLM Document Optimizer & Analyzer rodando localmente!")
                print(f" Acesse em seu navegador: http://localhost:{PORT}")
                print(f" Pasta de Trabalho: {os.getcwd()}")
                print(" Para encerrar o servidor, pressione CTRL+C neste console.")
                print("=" * 70)
                
                # Abre o navegador após 1 segundo
                threading.Timer(1.0, open_browser).start()
                server_started = True
                
                httpd.serve_forever()
        except OSError:
            print(f"Porta {PORT} já está em uso. Tentando a porta {PORT + 1}...")
            PORT += 1
        except KeyboardInterrupt:
            print("\nServidor encerrado com sucesso. Até mais!")
            sys.exit(0)
            
    if not server_started:
        print("Erro: Não foi possível encontrar uma porta livre para iniciar o servidor.")
        sys.exit(1)
