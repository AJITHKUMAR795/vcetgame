# VCET 3D Campus Arena & Explorer

An interactive WebGL 3D Digital Twin of **Velalar College of Engineering & Technology (VCET), Erode** featuring a full-scale, real-time **Multiplayer First-Person Shooter** and **AI Bot Invasion** mode playable across Desktop, Laptop, and Mobile browsers.

- **Live Web App:** [vcetgame.vercel.app](https://vcetgame.vercel.app)
- **Multiplayer Socket Server:** `https://vcetgame-socket.onrender.com`
- **Project Presentation (PDF):** [VCET Campus Arena Presentation (10-Slide Deck)](docs/VCET_Campus_Arena_Presentation.pdf)

---

## Key Features

- **Dual-Mode Experience:** Toggle seamlessly between **Game Mode** (default FPS Combat Arena) and **Explorer Mode** (preserved 3D campus tour, building search & details, A* walking navigation across 13 road segments, and real-time Erode solar lighting).
- **18 Enterable Campus Landmarks:** Multi-floor Main Block with twin dog-leg staircases, IT Park, Civil & Mechanical Block, Men's & Girls' Hostels, L-Block, Canteen, Indoor Games, VET Arts, Student Lounge, and Generator Room.
- **BVH Capsule Physics & Arsenal:** Sub-stepped `three-mesh-bvh` collision solver with anti-tunneling wall sliding, 10 arena spawn points, 16 tactical cover props / jump pads, and 3 weapons (`Vanguard AR-15`, `Campus PDW-9`, `Tactical P-226`).
- **25Hz Real-Time Multiplayer:** Node.js + Socket.io server supporting **Alpha vs. Omega (TDM)**, **Free-For-All**, and **Co-op Bot Invasion** with room codes, `Tab` scoreboard, kill feed, and 25/50 HP hit validation.
- **Cross-Platform Controls:** Desktop Pointer Lock (`WASD`, `Shift` sprint, `LMB`/`F` fire, `R` reload, `1/2/3` weapons) and automatic Mobile multi-touch HUD (virtual joystick, drag-to-aim, Fire, Jump, Reload).

---

## Documentation & Presentation

| Resource | Description | Link |
| :--- | :--- | :--- |
| **Project Presentation** | 10-slide widescreen technical deck covering architecture, physics, AI, and cloud deployment | [VCET_Campus_Arena_Presentation.pdf](docs/VCET_Campus_Arena_Presentation.pdf) |
| **Campus Layout** | Coordinates and structural breakdown of VCET campus landmarks | [campus-layout.md](docs/campus-layout.md) |
| **Campus Research** | Architectural survey and reference notes | [campus-research.md](docs/campus-research.md) |
| **Development Guide** | Local development and codebase workflow notes | [development-guide.md](docs/development-guide.md) |

---

## Local Development

```bash
# Install dependencies
npm install

# Run Next.js frontend (:3000) + Socket.io multiplayer server (:3001) together
npm run dev:mp
```
