@echo off
rem Deschide telecomanda hartii (reveal) cu cheia echipei pusa deja in link. Serverul trebuie sa ruleze pe portul 8000.
set /p KEY=<"%~dp0server\data\admin_key.txt"
start "" "http://localhost:8000/city/control#%KEY%"
