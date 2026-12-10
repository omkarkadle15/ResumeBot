"""python -m src.demo  - runs the demo queries, the hallucinate flag, an out-of-scope query, and the roast."""
from .bot import ask, roast

for q in ["What skills do I have?", "Tell me about a project I worked on.", "Which technologies have I used?"]:
    print(f"\n### {q}\n{ask(q)['answer']}")

print("\n### Out-of-scope (should refuse)\n" + ask("What is my favourite pizza topping?", debug=True)["answer"])
print("\n### hallucinate=True\n" + ask("What skills do I have?", hallucinate=True)["answer"])
print("\n### Roast\n" + roast()["roast"])
