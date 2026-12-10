## ADDED Requirements

### Requirement: Tree categories screen
The web application SHALL offer, from the organization card of the home page, a "tree categories" screen with the name, weight and number of elements of each category, ordered by weight and then by name. Users who manage spaces over the whole organization SHALL be able to create categories and change their name and weight, and delete those created by the organization that no element uses; other users SHALL see the list read-only.

#### Scenario: Change the weight of a category
- **WHEN** an administrator of the organization sets the weight of Común to 2 and then opens the spaces of a site
- **THEN** the common areas appear before the floors under each building

#### Scenario: Create and use a category
- **WHEN** an administrator creates the category "Servicios" with weight 7
- **THEN** it appears in the list and can be chosen in the forms of spaces and doors

#### Scenario: Category that cannot be deleted
- **WHEN** an administrator looks at a default category or one used by some element
- **THEN** the screen offers no deletion and explains why

#### Scenario: Site administrator
- **WHEN** a user who manages spaces only in one site opens the screen
- **THEN** the application shows the categories without any action to create, modify or delete

## MODIFIED Requirements

### Requirement: Space tree ordered by weight
The web application SHALL show, under each space of the tree, its child spaces and the access points that lead to it in a single list ordered by the weight of their category, then by position, then by name. The forms of spaces and access points, except for the root, SHALL offer a category selector, set on creation to the default category of the chosen type and following the type until the user chooses one, and an optional position under "advanced".

#### Scenario: Entrance before the elevator and the buildings
- **WHEN** the root of a site has the entrance door of the category Acceso, the elevator of the category Circulación and a building of the category Sector
- **THEN** the tree shows under the root the entrance, then the elevator, then the building with its own children inside it

#### Scenario: Change the weight of an element
- **WHEN** an administrator edits the elevator and chooses the category Acceso
- **THEN** the tree shows the elevator and the entrance ordered by name, both before the building, without reloading the page

#### Scenario: Weight follows the type
- **WHEN** an administrator adding inside a building chooses floor and then common area without touching the category
- **THEN** the category selector shows Nivel and then Común

#### Scenario: Weight chosen by hand
- **WHEN** an administrator chooses the category Sector and then changes the type
- **THEN** the category selector keeps Sector

#### Scenario: Position inside the category
- **WHEN** an administrator gives position 1 to "Segundo subsuelo" under a car park that also has "Primer subsuelo" without position
- **THEN** the tree shows "Segundo subsuelo" before "Primer subsuelo"

#### Scenario: Root without weight field
- **WHEN** an administrator edits the root of the site
- **THEN** the form shows neither the category selector nor the position

### Requirement: One catalog of space and door types
The web application SHALL offer, when adding inside a space, a single list with the types of space, car park and parking included, and the types of access point, grouped, and SHALL ask, for an access point, its name, the space it is entered from (optional) and its fail mode with no value chosen beforehand, leading to the space where it is added, and SHALL explain that it protects the entrance to that space and to everything it contains.

#### Scenario: Add a door inside a unit
- **WHEN** an administrator adds inside unit 5B the type door, with a name, the hallway as origin and fail-secure mode
- **THEN** the door appears under 5B in the tree without reloading the page

#### Scenario: Add a space with the same list
- **WHEN** an administrator adds inside a building the type floor
- **THEN** the form asks only for the data of a space and the floor appears under the building

#### Scenario: Fail mode is required
- **WHEN** an administrator chooses a door type in the list
- **THEN** no fail mode is chosen beforehand, and the form explains what happens to the door without power in each mode

#### Scenario: Gate of a car park
- **WHEN** an administrator adds a gate inside the car park "Estacionamiento"
- **THEN** the form says that the gate protects the entrance to "Estacionamiento" and to everything it contains

#### Scenario: Car park and parking in the list
- **WHEN** an administrator opens the list of types inside a space
- **THEN** the list offers "Estacionamiento" and "Cochera" as different space types
