## ADDED Requirements

### Requirement: Space tree ordered by weight
The web application SHALL show, under each space of the tree, its child spaces and the access points that lead to it in a single list ordered by weight and then by name. It SHALL show a "weight in the tree" field in the forms of spaces and access points, except for the root, filled on creation with the default weight of the chosen type, and following the type while the user has not edited it.

#### Scenario: Entrance before the elevator and the buildings
- **WHEN** the root of a site has the entrance door with weight 1, the elevator with weight 2 and a building with weight 3
- **THEN** the tree shows under the root the entrance, then the elevator, then the building with its own children inside it

#### Scenario: Change the weight of an element
- **WHEN** an administrator edits the elevator and sets weight 1
- **THEN** the tree shows the elevator and the entrance ordered by name, both before the building, without reloading the page

#### Scenario: Weight follows the type
- **WHEN** an administrator adding inside a building chooses floor and then common area without touching the weight
- **THEN** the weight field shows 4 and then 5

#### Scenario: Weight chosen by hand
- **WHEN** an administrator sets weight 1 and then changes the type
- **THEN** the weight field keeps 1

#### Scenario: Root without weight field
- **WHEN** an administrator edits the root of the site
- **THEN** the form does not show the weight field
