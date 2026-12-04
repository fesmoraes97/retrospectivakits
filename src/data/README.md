# Formato dos dados (um arquivo RXX.json por rodada)

{ "r": 1, "games": [ GAME... ], "stories": [ STORY... ], "notes": "" }

GAME = { "g": nº do arquivo, "d": "28/01", "wd": "QUA", "t": "19:00", "st": "ARENA MRV", "city": "Belo Horizonte/MG",
         "h": SIDE (mandante, camisa de cima), "a": SIDE (visitante, camisa de baixo) }
SIDE = { "tm": "CAM", "s": gols, "k": rótulo da camisa ("TITULAR"/"RESERVA"/"TERCEIRA"/...),
         "b": "E" selo dourado (estreia/1ª aparição) | "M" selo prateado (modificação) | null,
         "c": ["cores", "principais"], "gk": "cor do goleiro", "sp": "patrocinador master" | null }
STORY = { "f": "1-1", "tm": "CAM", "k": "TITULAR", "type": "estreia|primeira_aparicao|modificacao|...",
          "tags": [...], "txt": "resumo", "foto": "Fulano / Clube" }

Selo dourado = estreia de camisa / primeira aparição no perfil; selo prateado = modificação.
Fornecedores por time ficam em suppliers.json (só exceções vão nos jogos, campo "f").
