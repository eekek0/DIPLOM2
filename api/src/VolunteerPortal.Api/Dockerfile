FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY . .
RUN dotnet restore "api/src/VolunteerPortal.Api/VolunteerPortal.Api.csproj"
RUN dotnet publish "api/src/VolunteerPortal.Api/VolunteerPortal.Api.csproj" -c Release -o /app/publish

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "VolunteerPortal.Api.dll"]
