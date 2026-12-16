# Build the Vite application.
FROM node:22-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# These values are compiled into the browser bundle. Override them with
# --build-arg (or the matching values in docker-compose.yml) when needed.
ARG VITE_BASE_URL=https://expense-backend.infinitycodehubltd.com/public/api/
ARG VITE_IMAGE_URL=https://expense-backend.infinitycodehubltd.com/public/storage/
ENV VITE_BASE_URL=$VITE_BASE_URL
ENV VITE_IMAGE_URL=$VITE_IMAGE_URL

RUN npx vite build --configLoader native

# Serve the compiled SPA.
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
