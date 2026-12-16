FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

COPY FinanceTracker.Api/FinanceTracker.Api.csproj FinanceTracker.Api/
RUN dotnet restore FinanceTracker.Api/FinanceTracker.Api.csproj

COPY FinanceTracker.Api/ FinanceTracker.Api/
WORKDIR /src/FinanceTracker.Api
RUN dotnet publish FinanceTracker.Api.csproj --configuration Release --no-restore --output /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "dotnet FinanceTracker.Api.dll --urls http://0.0.0.0:${PORT:-8080}"]
