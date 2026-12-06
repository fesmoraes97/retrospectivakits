FROM node:22-alpine AS build
WORKDIR /app/src
COPY src/package*.json ./
# Alinha o npm do build (Alpine traz 10.x) com o que gerou o package-lock.json (npm 11),
# evitando erro de "package.json e package-lock.json fora de sincronia" no npm ci.
RUN npm install -g npm@11 && npm ci
COPY . /app
RUN npm run build
# dist/: a retrospectiva em /retrospectiva-2026/ (sem src/) e raiz-do-dominio/ na raiz do site.
RUN mkdir -p /app/dist/retrospectiva-2026 && cd /app \
    && cp -r raiz-do-dominio/. dist/ \
    && find . -mindepth 1 -maxdepth 1 ! -name src ! -name raiz-do-dominio ! -name dist ! -name nginx.conf \
       -exec cp -r {} dist/retrospectiva-2026/ \;

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
