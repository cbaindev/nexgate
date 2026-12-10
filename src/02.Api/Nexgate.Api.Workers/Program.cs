using Nexgate.Common.BuildingBlocks.Telemetry;
using Nexgate.Api.Workers;
using Nexgate.Service.Audit;

var builder = Host.CreateApplicationBuilder(args);

builder.AddNexgateTelemetry("nexgate-workers");
builder.Services.AddHostedService<Worker>();

// Log de sistema y purga diaria de los dos logs (D-53).
builder.Services.AddAuditService();
builder.Logging.AddNexgateSystemLog("workers");
builder.Services.AddAuditPurgeSchedule();

builder.Build().Run();
