namespace AppSukran.Application.Common.Models;

public sealed record CategoryResponse(string Id, string RestaurantId, string Name, string Description, string ImageUrl, string? NameEn = null);
