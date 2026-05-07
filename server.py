#!/usr/bin/env python3
"""
CalcX - Local Server
Run this to open the calculator in your browser.

Usage:
    python server.py
    python server.py --port 8080
"""

import http.server
import socketserver
import webbrowser
import argparse
import os
import sys


def main():
    parser = argparse.ArgumentParser(description='CalcX local server')
    parser.add_argument('--port', type=int, default=8001,
                        help='Port to serve on (default: 8001)')
    parser.add_argument('--no-browser', action='store_true',
                        help='Do not auto-open browser')
    args = parser.parse_args()

    # Change to the directory of this script
    script_dir = os.path.dirname(os.path.abspath(__file__))
    os.chdir(script_dir)

    PORT = args.port

    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self, format, *args):
            # Clean output
            print(f"  [{self.address_string()}] {format % args}")

    try:
        with socketserver.TCPServer(("", PORT), Handler) as httpd:
            url = f"http://localhost:{PORT}"
            print(f"\n  CalcX running at {url}")
            print(f"  Press Ctrl+C to stop\n")

            if not args.no_browser:
                webbrowser.open(url)

            httpd.serve_forever()

    except OSError:
        print(f"\n  Port {PORT} is busy. Try: python server.py --port 8080\n")
        sys.exit(1)
    except KeyboardInterrupt:
        print("\n\n  Server stopped.\n")


if __name__ == '__main__':
    main()
