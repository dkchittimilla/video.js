/**
 * XmlQueryTool — parses and queries XML documents loaded from the remote server.
 *
 * Supported operations:
 *   load(filename, xmlString)          - parse and store a document
 *   loadAll({ filename: xmlString })   - bulk load
 *   listDocuments()                    - names of loaded docs
 *   schema(filename)                   - inferred structure of a document
 *   query(tag, filters)                - find elements across all documents
 *   queryFile(filename, tag, filters)  - find elements in one document
 *
 * Filters are key/value pairs matched case-insensitively against element
 * children or XML attributes (attribute keys are prefixed with "@_").
 */

const { XMLParser } = require('fast-xml-parser');

class XmlQueryTool {
  constructor() {
    this.parser = new XMLParser({
      ignoreAttributes: false,
      attributeNamePrefix: '@_',
      parseAttributeValue: true,
      trimValues: true,
      isArray: () => false,
    });
    this.documents = {};
  }

  load(filename, xmlContent) {
    this.documents[filename] = this.parser.parse(xmlContent);
  }

  loadAll(xmlFiles) {
    for (const [filename, content] of Object.entries(xmlFiles)) {
      this.load(filename, content);
    }
  }

  listDocuments() {
    return Object.keys(this.documents);
  }

  schema(filename) {
    const doc = this._getDoc(filename);
    return this._buildSchema(doc, 0);
  }

  query(tag, filters = {}) {
    const results = [];
    for (const filename of Object.keys(this.documents)) {
      results.push(...this._searchDoc(filename, tag));
    }
    return this._applyFilters(results, filters);
  }

  queryFile(filename, tag, filters = {}) {
    const results = this._searchDoc(filename, tag);
    return this._applyFilters(results, filters);
  }

  // ── private ────────────────────────────────────────────────────────────────

  _getDoc(filename) {
    const doc = this.documents[filename];
    if (!doc) throw new Error(`Document not loaded: ${filename}`);
    return doc;
  }

  _searchDoc(filename, tag) {
    const doc = this._getDoc(filename);
    const results = [];
    this._walk(doc, tag, filename, results);
    return results;
  }

  _walk(node, tag, filename, results) {
    if (!node || typeof node !== 'object') return;
    for (const [key, value] of Object.entries(node)) {
      if (key === tag) {
        const items = Array.isArray(value) ? value : [value];
        for (const item of items) {
          results.push({ file: filename, tag, data: item });
        }
      } else {
        this._walk(value, tag, filename, results);
      }
    }
  }

  _applyFilters(results, filters) {
    if (!Object.keys(filters).length) return results;
    return results.filter(({ data }) =>
      Object.entries(filters).every(([key, value]) => {
        // match both plain child elements and XML attributes (@_key)
        const raw = data[key] ?? data[`@_${key}`] ?? '';
        return String(raw).toLowerCase().includes(String(value).toLowerCase());
      })
    );
  }

  _buildSchema(node, depth) {
    if (depth > 4 || !node || typeof node !== 'object') return typeof node;
    const schema = {};
    for (const [key, value] of Object.entries(node)) {
      schema[key] = Array.isArray(value)
        ? `Array[${value.length}] of ${this._buildSchema(value[0], depth + 1)}`
        : this._buildSchema(value, depth + 1);
    }
    return schema;
  }
}

module.exports = XmlQueryTool;
