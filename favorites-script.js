let favorites = JSON.parse(localStorage.getItem('movieFavorites')) || [];

const favoritesGrid = document.getElementById('favorites-grid');
const favoritesEmpty = document.getElementById('favorites-empty');
const favoritesCount = document.getElementById('favorites-count');

function initPage() {
    updateStats();
    displayFavorites();
    setupEventListeners();
    initializeMobileNavigation();
}

function initializeMobileNavigation() {
    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.querySelector('.nav-links');
    
    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            menuToggle.classList.toggle('active');
            navLinks.classList.toggle('mobile-open');
        });
        
        const navLinksElements = navLinks.querySelectorAll('a');
        navLinksElements.forEach(link => {
            link.addEventListener('click', () => {
                menuToggle.classList.remove('active');
                navLinks.classList.remove('mobile-open');
            });
        });
        
        document.addEventListener('click', (e) => {
            if (!menuToggle.contains(e.target) && !navLinks.contains(e.target)) {
                menuToggle.classList.remove('active');
                navLinks.classList.remove('mobile-open');
            }
        });
    }
}


function updateStats() {
    favoritesCount.textContent = favorites.length;
}

function showTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.target.classList.add('active');
    
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    document.getElementById(`${tabName}-section`).classList.add('active');
}

// Display favorites
function displayFavorites() {
    if (favorites.length === 0) {
        favoritesGrid.style.display = 'none';
        favoritesEmpty.style.display = 'block';
        return;
    }
    
    favoritesGrid.style.display = 'grid';
    favoritesEmpty.style.display = 'none';
    
    favoritesGrid.innerHTML = favorites.map(movie => createMovieCard(movie)).join('');
}

// Create movie card HTML
function createMovieCard(movie) {
    return `
        <div class="movie-card" onclick="viewMovieDetails(${movie.id})">
            <img src="${movie.poster || movie.posterMedium || '/placeholder-image.jpg'}" 
                 alt="${movie.title}" 
                 onerror="this.src='/placeholder-image.jpg'" />
            <h3>${movie.title}</h3>
            <div class="info">
                <span class="rating">⭐ ${movie.user_rating || 'N/A'}</span>
                <span class="year">${movie.year || 'Unknown'}</span>
            </div>
            <div class="genres">${movie.genre_names?.slice(0, 2).join(', ') || 'Unknown'}</div>
            <div class="card-actions">
                <button class="action-btn remove-btn" onclick="removeMovie(event, ${movie.id})">
                    🗑️ Remove
                </button>
                <button class="action-btn view-btn" onclick="viewMovieTrailer(event, ${movie.id})">
                    ▶️ Trailer
                </button>
            </div>
        </div>
    `;
}

// Remove movie from list
function removeMovie(event, movieId) {
    event.stopPropagation();
    
    if (!confirm('Are you sure you want to remove this movie from your favorites?')) {
        return;
    }
    
    favorites = favorites.filter(movie => movie.id !== movieId);
    localStorage.setItem('movieFavorites', JSON.stringify(favorites));
    displayFavorites();
    updateStats();
    
    showNotification('Removed from favorites');
}

// View movie details
function viewMovieDetails(movieId) {
    sessionStorage.setItem('viewMovieId', movieId);
    window.location.href = 'find.html';
}

// View movie trailer
function viewMovieTrailer(event, movieId) {
  event.stopPropagation();
  
  const movie = favorites.find(m => m.id === movieId);
  const movieTitle = movie ? movie.title : 'Movie Trailer';
  
  // Open YouTube search in new tab
  const searchQuery = encodeURIComponent(`${movieTitle} official trailer`);
  const trailerUrl = `https://www.youtube.com/results?search_query=${searchQuery}`;
  window.open(trailerUrl, '_blank');
  
  showNotification(`Opening ${movieTitle} trailer on YouTube`, 'info');
}



// Simple notification system
function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    Object.assign(notification.style, {
        position: 'fixed',
        top: '20px',
        right: '20px',
        padding: '15px 25px',
        borderRadius: '10px',
        color: 'white',
        fontWeight: 'bold',
        zIndex: '1001',
        transform: 'translateX(400px)',
        transition: 'transform 0.3s ease'
    });
    
    // Set background color based on type
    const backgrounds = {
        success: 'linear-gradient(135deg, #28a745, #20c997)',
        error: 'linear-gradient(135deg, #dc3545, #ff6b6b)',
        info: 'linear-gradient(135deg, #17a2b8, #00e0ff)'
    };
    notification.style.background = backgrounds[type] || backgrounds.info;
    
    document.body.appendChild(notification);
    
    setTimeout(() => notification.style.transform = 'translateX(0)', 100);
    setTimeout(() => {
        notification.style.transform = 'translateX(400px)';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

// Initialize page when loaded
window.addEventListener('DOMContentLoaded', function() {
    initPage();
});