#!/usr/bin/env node

/**
 * 🐳 GitHub Docker Orchestrator
 *
 * MCP Plugin for managing all 11 GitHub repositories
 * - Auto-discovers repositories from GitHub
 * - Builds Docker images
 * - Manages containers
 * - Provides health checks
 * - Orchestrates deployment
 *
 * Uses: GitHub MCP + Docker API
 */

const express = require('express');
const axios = require('axios');
const { execSync, spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3999;

// ============================================================
// Configuration
// ============================================================

const REPOSITORIES = [
  {
    id: 'ipfs-mcp',
    name: 'IPFS MCP Server',
    owner: 'sleeping-hope',
    repo: 'ipfs-mcp',
    port: 3001,
    type: 'mcp-server',
    language: 'javascript'
  },
  {
    id: 'github-mcp',
    name: 'GitHub MCP Server',
    owner: 'sleeping-hope',
    repo: 'github-mcp-server',
    port: 3002,
    type: 'mcp-server',
    language: 'javascript'
  },
  {
    id: 'bacalhau',
    name: 'Bacalhau Compute',
    owner: 'sleeping-hope',
    repo: 'bacalhau',
    port: 1234,
    type: 'compute-engine',
    language: 'go'
  },
  {
    id: 'ollama',
    name: 'Ollama LLM',
    owner: 'sleeping-hope',
    repo: 'ollama',
    port: 11434,
    type: 'llm-server',
    language: 'go'
  },
  {
    id: 'ipfs',
    name: 'IPFS Core',
    owner: 'sleeping-hope',
    repo: 'ipfs',
    port: 5001,
    type: 'protocol-implementation',
    language: 'go'
  },
  {
    id: 'helia',
    name: 'Helia IPFS',
    owner: 'sleeping-hope',
    repo: 'helia',
    port: 3003,
    type: 'library',
    language: 'javascript'
  },
  {
    id: 'js-ipfs-client',
    name: 'JS IPFS Client',
    owner: 'sleeping-hope',
    repo: 'js-ipfs-http-client',
    port: 3004,
    type: 'library',
    language: 'javascript'
  },
  {
    id: 'openai-agents',
    name: 'OpenAI Agents',
    owner: 'sleeping-hope',
    repo: 'openai-agents-python',
    port: 3005,
    type: 'library',
    language: 'python'
  },
  {
    id: 'service-worker-gateway',
    name: 'Service Worker Gateway',
    owner: 'ipfs',
    repo: 'service-worker-gateway',
    port: 9090,
    type: 'gateway',
    language: 'javascript'
  },
  {
    id: 'someguy',
    name: 'Someguy CLI',
    owner: 'ipfs',
    repo: 'someguy',
    port: 3006,
    type: 'utility',
    language: 'javascript'
  },
  {
    id: 'breeze',
    name: 'Breeze Docs',
    owner: 'Breeze',
    repo: 'breeze.github.io',
    port: 3007,
    type: 'documentation-site',
    language: 'javascript'
  }
];

// ============================================================
// GitHub API Client
// ============================================================

class GitHubClient {
  constructor(token) {
    this.token = token || process.env.GITHUB_TOKEN;
    this.baseURL = 'https://api.github.com';
  }

  async getRepository(owner, repo) {
    try {
      const response = await axios.get(
        `${this.baseURL}/repos/${owner}/${repo}`,
        { headers: { Authorization: `token ${this.token}` } }
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching ${owner}/${repo}:`, error.message);
      return null;
    }
  }

  async listReleases(owner, repo) {
    try {
      const response = await axios.get(
        `${this.baseURL}/repos/${owner}/${repo}/releases`,
        { headers: { Authorization: `token ${this.token}` } }
      );
      return response.data;
    } catch (error) {
      console.error(`Error fetching releases:`, error.message);
      return [];
    }
  }

  async getLatestRelease(owner, repo) {
    const releases = await this.listReleases(owner, repo);
    return releases.length > 0 ? releases[0] : null;
  }

  async cloneRepository(owner, repo, targetPath) {
    const url = `https://github.com/${owner}/${repo}.git`;
    try {
      execSync(`git clone ${url} ${targetPath}`, { stdio: 'inherit' });
      return true;
    } catch (error) {
      console.error(`Error cloning ${url}:`, error.message);
      return false;
    }
  }
}

// ============================================================
// Docker Manager
// ============================================================

class DockerManager {
  constructor() {
    this.containers = new Map();
  }

  async buildImage(repoId, dockerfile, tag) {
    try {
      const command = `docker build -t ${tag} -f ${dockerfile} .`;
      execSync(command, { stdio: 'inherit' });
      console.log(`✅ Built image: ${tag}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to build ${repoId}:`, error.message);
      return false;
    }
  }

  async runContainer(repoId, image, port, name) {
    try {
      const command = `docker run -d --name ${name} -p ${port}:${port} --restart unless-stopped ${image}`;
      const containerId = execSync(command).toString().trim();
      this.containers.set(repoId, { id: containerId, name, port });
      console.log(`✅ Started container: ${name} (${containerId.substring(0, 12)})`);
      return { id: containerId, name, port };
    } catch (error) {
      console.error(`❌ Failed to run ${repoId}:`, error.message);
      return null;
    }
  }

  async stopContainer(repoId) {
    const container = this.containers.get(repoId);
    if (!container) return false;

    try {
      execSync(`docker stop ${container.id}`);
      execSync(`docker rm ${container.id}`);
      this.containers.delete(repoId);
      console.log(`✅ Stopped container: ${container.name}`);
      return true;
    } catch (error) {
      console.error(`❌ Failed to stop ${repoId}:`, error.message);
      return false;
    }
  }

  async getContainerStatus(repoId) {
    const container = this.containers.get(repoId);
    if (!container) return { status: 'not-running' };

    try {
      const output = execSync(`docker inspect ${container.id} --format='{{.State.Running}}'`).toString().trim();
      return {
        status: output === 'true' ? 'running' : 'stopped',
        id: container.id,
        name: container.name,
        port: container.port
      };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }

  async listContainers() {
    const status = {};
    for (const [repoId] of this.containers) {
      status[repoId] = await this.getContainerStatus(repoId);
    }
    return status;
  }
}

// ============================================================
// Repository Manager
// ============================================================

class RepositoryManager {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.github = new GitHubClient();
    this.docker = new DockerManager();
    this.repos = new Map();
  }

  async discoverRepositories() {
    const discovered = [];
    for (const repo of REPOSITORIES) {
      const repoData = await this.github.getRepository(repo.owner, repo.repo);
      if (repoData) {
        this.repos.set(repo.id, {
          ...repo,
          ...repoData,
          status: 'discovered'
        });
        discovered.push({
          id: repo.id,
          name: repo.name,
          url: repoData.html_url,
          stars: repoData.stargazers_count,
          updated: repoData.updated_at
        });
      }
    }
    return discovered;
  }

  async cloneAll() {
    const results = [];
    for (const [repoId, repo] of this.repos) {
      const targetPath = path.join(this.baseDir, repoId);

      if (fs.existsSync(targetPath)) {
        console.log(`⏭️  Already cloned: ${repo.name}`);
        results.push({ id: repoId, status: 'already-cloned' });
        continue;
      }

      const success = await this.github.cloneRepository(repo.owner, repo.repo, targetPath);
      results.push({
        id: repoId,
        name: repo.name,
        status: success ? 'cloned' : 'failed',
        path: targetPath
      });
    }
    return results;
  }

  async getRepositoryInfo(repoId) {
    return this.repos.get(repoId) || null;
  }

  async getAllRepositoryInfo() {
    const info = {};
    for (const [repoId, repo] of this.repos) {
      info[repoId] = {
        name: repo.name,
        url: repo.html_url,
        type: repo.type,
        language: repo.language,
        port: repo.port,
        status: repo.status
      };
    }
    return info;
  }
}

// ============================================================
// REST API Endpoints
// ============================================================

app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'GitHub Docker Orchestrator',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

let manager;

// Initialize manager
app.post('/api/init', async (req, res) => {
  const { basePath } = req.body;
  manager = new RepositoryManager(basePath || path.join(__dirname, 'repos'));

  const discovered = await manager.discoverRepositories();
  res.json({
    message: 'Initialized',
    repositories_discovered: discovered.length,
    repositories: discovered
  });
});

// List all repositories
app.get('/api/repositories', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const repos = await manager.getAllRepositoryInfo();
  res.json(repos);
});

// Get specific repository
app.get('/api/repositories/:repoId', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const repo = await manager.getRepositoryInfo(req.params.repoId);
  if (!repo) {
    return res.status(404).json({ error: 'Repository not found' });
  }
  res.json(repo);
});

// Clone all repositories
app.post('/api/clone-all', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const results = await manager.cloneAll();
  res.json({
    message: 'Clone operation completed',
    results
  });
});

// Docker operations
app.post('/api/docker/run/:repoId', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const repo = await manager.getRepositoryInfo(req.params.repoId);
  if (!repo) {
    return res.status(404).json({ error: 'Repository not found' });
  }

  const image = req.body.image || `${req.params.repoId}:latest`;
  const container = await manager.docker.runContainer(
    req.params.repoId,
    image,
    repo.port,
    `${req.params.repoId}-container`
  );

  res.json({
    message: 'Container started',
    ...container
  });
});

app.post('/api/docker/stop/:repoId', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const success = await manager.docker.stopContainer(req.params.repoId);
  res.json({
    message: success ? 'Container stopped' : 'Container not found',
    success
  });
});

// Container status
app.get('/api/docker/status', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const status = await manager.docker.listContainers();
  res.json(status);
});

app.get('/api/docker/status/:repoId', async (req, res) => {
  if (!manager) {
    return res.status(400).json({ error: 'Manager not initialized' });
  }

  const status = await manager.docker.getContainerStatus(req.params.repoId);
  res.json(status);
});

// ============================================================
// Server Startup
// ============================================================

const server = app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════════════════════════════╗
║                                                          ║
║  🐳 GitHub Docker Orchestrator                          ║
║                                                          ║
║  Running on http://localhost:${PORT}                     ║
║                                                          ║
║  📍 Endpoints:                                           ║
║     • POST   /api/init                  - Initialize    ║
║     • GET    /api/repositories          - List repos    ║
║     • GET    /api/repositories/:id      - Get repo      ║
║     • POST   /api/clone-all             - Clone all     ║
║     • POST   /api/docker/run/:id        - Run Docker    ║
║     • POST   /api/docker/stop/:id       - Stop Docker   ║
║     • GET    /api/docker/status         - Check status  ║
║                                                          ║
║  🔗 Manages 11 GitHub Repositories:                     ║
║     • IPFS-MCP, GitHub-MCP               ║
║     • Bacalhau, Ollama, IPFS             ║
║     • Helia, JS-IPFS-Client              ║
║     • OpenAI-Agents, Service-Worker      ║
║     • Someguy, Breeze                    ║
║                                                          ║
╚══════════════════════════════════════════════════════════╝
  `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = { RepositoryManager, GitHubClient, DockerManager };
