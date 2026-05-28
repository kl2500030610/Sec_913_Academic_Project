# Stage 1: Build the React application
FROM node:20 AS build
WORKDIR /app

# Copy dependency mappings and install packages
COPY package*.json ./
RUN npm ci

# Copy the source and build the distribution assets
COPY . .
RUN npm run build

# Stage 2: Serve the compiled production files using Nginx
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
