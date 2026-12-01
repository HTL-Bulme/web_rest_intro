const express = require('express');
const jwt = require('jsonwebtoken');

const app = express();
app.use(express.json());
const port = 3000;
const version = 'v1';
const JWT_SECRET = 'cs@bulme';  // don't ever do this in production!!!

app.get(`/api/${version}/`, (req, res) => {
  res.send('Hello World!');
});

app.post(`/api/${version}/`, (req, res) => {
  res.send('Got a POST request');
});

app.put(`/api/${version}/user`, (req, res) => {
  res.send('Got a PUT request at /user');
});

app.delete(`/api/${version}/user`, (req, res) => {
  res.send('Got a DELETE request at /user');
});

app.post(`/api/${version}/login`, (req, res) => {
  if (!req.body) {
    return res.status(400).json({ error: 'Request body missing' });
  }
  const { username, password } = req.body;

  if (typeof username === 'undefined' || typeof password === 'undefined') {
    return res.status(400).json(
      { error: 'Username and password are required.' }
    );
  }

  if (username === 'gerald' && password === '1234567') {
    const payload = {
      username,
    }
    const access_token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
    return res.json({
      message: 'Authentication successful',
      access_token,
    });
  } else {
    return res.status(401).json({ error: 'Invalid user name or password', });
  }
});

// --- Middleware to Verify JWT ---
function verifyJWT(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader?.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: 'Access token missing' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user; // Attach decoded payload to the request object
    next();
  });
}

// --- Protected Routes ---
app.get(`/api/${version}/protected-data/`, verifyJWT, (req, res) => {

  // req.user contains the decoded JWT data (username, dn, mail, etc.)
  res.json({
    message: 'Access granted to protected route',
    user: req.user,
  });
});

app.get(`/api/${version}/weather/`, verifyJWT, (req, res) => {

  // req.user contains the decoded JWT data (username, dn, mail, etc.)
  res.json({
    weather_forecast: 'perfect weather for programming',
    user: req.user,
  });
});



app.listen(port, () => {
  console.log(`Example app listening on port ${port}`);
});
