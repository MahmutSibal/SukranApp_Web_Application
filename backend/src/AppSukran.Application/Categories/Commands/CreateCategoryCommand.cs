using MediatR;

namespace AppSukran.Application.Categories.Commands;

public sealed record CreateCategoryCommand(string RestaurantId, string Name, string Description, string ImageUrl, string? NameEn = null) : IRequest<string>;
