# Wukong Survivors

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Build Status](https://img.shields.io/github/actions/workflow/status/nusr/survivor-game/deploy.yml?branch=main)](https://github.com/nusr/survivor-game/actions/workflows/deploy.yml)
[![codecov](https://codecov.io/gh/nusr/wukong-survivors/graph/badge.svg?token=oDuxZ0od7n)](https://codecov.io/gh/nusr/wukong-survivors)

English | [中文](./README_ZH.md)

## 🎮 Project Overview

Wukong Survivors is a roguelike survivor game inspired by _Black Myth: Wukong_ and _Vampire Survivors_, built with Phaser.js, React, and Vite. Embark on an epic journey through legendary chapters from the Journey to the West, unlock powerful characters, and survive against endless waves of enemies.

The game supports PC, mobile, and tablet devices.

Use WASD or the arrow keys to move on desktop, or the on-screen joystick on
touch devices. Character and chapter cards can also be selected with Tab and
Enter or Space.

![GIF](./public/assets/demo.gif)

[Onlnie Demo](https://nusr.github.io/wukong-survivors/)

Mobile users can scan the QR Code below to play instantly.

![Mobile](./public/assets/mobile.png)

### ✨ Key Features

- 🐵 **35 Playable Characters** - Unlock iconic characters from Journey to the West, including the Destined One, Bull King, Erlang Shen, Nezha, Guanyin, the Six-Eared Macaque, and more
- 🗺️ **6 Unique Chapters** - Explore diverse maps from Black Wind Mountain to Mount Sumeru
- ⚔️ **41 Mythical Weapons** - Collect, craft and upgrade weapons like the Golden Staff, Plantain Fan, Samadhi Fire, Lotus Lantern and the Xiaotian Hound companion
- 🎯 **Roguelike Progression** - Each run offers different upgrades and elixirs to create unique builds
- 💪 **Permanent Upgrades** - Spend gold to permanently enhance attack, health, armor, luck, and speed
- 🌍 **Multi-language Support** - Available in 10 languages: English, 中文, 日本語, 한국어, Français, Deutsch, Español, Português, Русский, 繁體中文
- 🤖 **Auto-Play Mode** - Automatically control your character to attack enemies and collect items
- 🔓 **One-Click Unlock** - Instantly unlock all chapters with a single click
- 🔊 **Volume Control** - Adjust the game's music volume to your preference
- ⏱️ **Chapter Time Setting** - Customize the duration of each chapter level

## 🚀 Installation Instructions

### Prerequisites

- Node.js (version 20 or higher)
- npm

### Installation Steps

```bash
# Clone the repository
git clone https://github.com/nusr/survivor-game.git
cd survivor-game

# Install dependencies
npm i -g yarn
yarn

# Start development server
npm start
```

The game will open at `http://localhost:3000`

### Build for Production

```bash
npm run build
```

### Run with Preview

```bash
npm run preview
```

### Testing

```bash
# Run all tests
npm test

# Run end-to-end tests
npm run e2e

# Lint, type-check and format
npm run lint
npm run type-check
npm run format
```

A pre-commit hook runs `oxlint --fix` and the related unit tests on staged files (via lint-staged), followed by a type check.

## 🏗️ Tech Stack

- **Game Engine**: [Phaser.js](https://phaser.io/) - HTML5 game framework
- **Frontend Framework**: [React](https://react.dev/) - UI components
- **Build Tool**: [Vite](https://vitejs.dev/) - Fast development and builds
- **State Management**: [Zustand](https://github.com/pmndrs/zustand) - Lightweight state management
- **Language**: TypeScript - Type-safe development
- **i18n**: [react-i18next](https://react.i18next.com/) - Internationalization
- **Testing**: [Vitest](https://vitest.dev/) - Unit testing

## 🙏 Acknowledgments

- Inspired by _Black Myth: Wukong_, _Vampire Survivors_
