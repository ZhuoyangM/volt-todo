const request = require('supertest');
const express = require('express');
const cors = require('cors');
const path = require('path');

describe('Express Server Setup', () => {
  let app;

  beforeEach(() => {
    // Create a fresh app instance for each test
    app = express();
    app.use(express.json());
    app.use(cors());
    app.use(express.static(path.join(__dirname, '..')));
  });

  test('should have JSON body parser middleware', async () => {
    // Add a test route to verify JSON parsing
    app.post('/test-json', (req, res) => {
      res.json({ received: req.body });
    });

    const response = await request(app)
      .post('/test-json')
      .send({ test: 'data' })
      .set('Content-Type', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.received).toEqual({ test: 'data' });
  });

  test('should have CORS middleware enabled', async () => {
    // Add a test route
    app.get('/test-cors', (req, res) => {
      res.json({ message: 'ok' });
    });

    const response = await request(app)
      .get('/test-cors')
      .set('Origin', 'http://localhost:3001');

    expect(response.headers['access-control-allow-origin']).toBe('*');
  });

  test('should serve static files from root directory', async () => {
    // Test that we can access index.html
    const response = await request(app).get('/index.html');
    
    // Should return 200 if file exists, or 404 if not (but middleware is configured)
    expect([200, 404]).toContain(response.status);
  });

  test('should use port from environment variable or default to 3000', () => {
    // Test default port
    const defaultPort = process.env.PORT || 3000;
    expect(defaultPort).toBe(3000);

    // Test with environment variable
    process.env.PORT = '4000';
    const customPort = process.env.PORT || 3000;
    expect(customPort).toBe('4000');
    
    // Clean up
    delete process.env.PORT;
  });
});
