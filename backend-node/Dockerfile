FROM node:20

WORKDIR /app

# Copy dependency configs first for caching
COPY package*.json ./
RUN npm ci

# Copy download helper and cache the model inside the docker image during build
COPY download-model.js ./
RUN node download-model.js

# Copy remaining source code
COPY . .

EXPOSE 3000

# Run in production mode
ENV NODE_ENV=production

CMD ["npm", "start"]
