/**
 * XmlFetcher — connects to the remote server and downloads XML files.
 */

const axios = require('axios');

class XmlFetcher {
  constructor(baseUrl) {
    this.client = axios.create({
      baseURL: baseUrl,
      timeout: 10000,
    });
  }

  async listFiles() {
    const { data } = await this.client.get('/files');
    return data.files;
  }

  async fetchFile(filename) {
    const { data } = await this.client.get(`/files/${filename}`, {
      responseType: 'text',
    });
    return data;
  }

  async fetchAll() {
    const files = await this.listFiles();
    const results = {};
    await Promise.all(
      files.map(async (f) => {
        results[f.name] = await this.fetchFile(f.name);
      })
    );
    return results;
  }
}

module.exports = XmlFetcher;
